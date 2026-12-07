import { LlmAdapter, LlmError } from '@deepseek-ai/dsh-llm'
import { RequestError } from '@agentclientprotocol/sdk'
import { DEFAULT_CONTEXT_WINDOW, parseSubagentRoute, resolveDiscoveryWorkspace, snapshotConfig } from './config.js'
import { isLocalDeployment } from './deployment.js'
import { AntigravityError } from './errors.js'
import { openSubagentBridge } from './subagent-bridge.js'
import { AcpProcess } from './acp-process.js'
import { NativeAcpSession } from './native-session.js'
import {
  buildPromptBlocks,
  hasActiveImages,
  isHumanMessage,
  MAX_SINGLE_IMAGE_BYTES,
  messageSignature,
  pendingUserMessages,
  reasoningMetadata,
  utilityPrompt,
} from './model-utils.js'

export const PROVIDER = 'antigravity-native'
const DEFAULT_SESSION_IDLE_TTL_MS = 15 * 60 * 1000
const DEFAULT_MAX_CACHED_SESSIONS = 6
// `autoApproveTools` changes the agy argv, so it must retire live processes like the other spawn options.
const RESTART_CONFIG_KEYS = ['binaryPath', 'sandbox', 'autoApproveTools', 'allowNonLocalhost']
const BRIDGE_CONFIG_KEYS = ['subagentRoute']
const DISCOVERY_CONFIG_KEYS = ['discoveryWorkspace']
const ALL_CONFIG_KEYS = [
  'generateTitle', 'showToolUpdates', 'binaryPath', 'discoveryWorkspace', 'sandbox', 'autoApproveTools',
  'allowNonLocalhost', 'subagentRoute', 'requestTimeoutMs', 'stopGraceMs', 'contextWindow', 'maxPromptBytes',
]

function catalogFromSession(session) {
  const modelOption = session.configOptions.find(option => option.id === 'model')
  const thinkingOption = session.configOptions.find(option => option.category === 'thought_level')
  const reasoning = reasoningMetadata(thinkingOption)
  const supportsImage = session.promptCapabilities?.image === true
  const models = (modelOption?.options ?? []).flatMap(entry =>
    'value' in entry ? [entry] : (entry.options ?? []),
  ).map(model => ({
    id: model.value,
    name: model.name || model.value,
    description: 'Antigravity ACP with agy-native history and tools',
    reasoning,
  }))
  return { models, reasoning, supportsImage }
}

function failure(message, code) {
  return new LlmError(message, code)
}

function formatTokenCount(count) {
  if (count >= 1_000_000) return `${(count / 1_000_000).toFixed(1)}M`
  if (count >= 1_000) return `${(count / 1_000).toFixed(1)}k`
  return String(count)
}

function formatCompactSummary(result) {
  const beforeUsed = result.before?.used
  const afterUsed = result.after?.used
  const size = result.after?.size ?? result.before?.size
  if (afterUsed !== undefined && size !== undefined) {
    if (beforeUsed !== undefined && beforeUsed > 0) {
      return `Compacted Antigravity context (${formatTokenCount(beforeUsed)} → ${formatTokenCount(afterUsed)} / ${formatTokenCount(size)}).`
    }
    return `Compacted Antigravity context (${formatTokenCount(afterUsed)} / ${formatTokenCount(size)}).`
  }
  if (afterUsed !== undefined) {
    return `Compacted Antigravity context (${formatTokenCount(afterUsed)} tokens).`
  }
  return 'Compacted Antigravity conversation history.'
}

function classify(error) {
  if (error instanceof LlmError) return error
  if (error instanceof AntigravityError) return failure(error.message, error.code)
  if (error instanceof RequestError) {
    if (error.code === -32000) {
      return failure('Sign in with the official agy outside DSH, then retry. This plugin never starts authentication.', 'ACP_AUTH_REQUIRED')
    }
    return failure(`Antigravity rejected the ACP request (${error.code}).`, 'ACP_RPC_ERROR')
  }
  return failure('Antigravity disconnected. Reopen the Session and check the agy history before retrying.', 'ACP_DISCONNECTED')
}

/** Native DSH model adapter backed by persistent, append-only agy sessions. */
export class AntigravityNativeAdapter extends LlmAdapter {
  constructor(config, ctx, store, options = {}) {
    super()
    this.config = config
    this.ctx = ctx
    this.store = store
    this.sessions = new Map()
    this.idleTimers = new Map()
    this.activePrompts = new Map()
    this.retiring = new Set()
    this.discoveredContextWindows = new Map()
    this.catalog = undefined
    this.discovery = undefined
    this.preferFreshDiscovery = false
    this.configGeneration = 0
    this.lastConfig = snapshotConfig(config)
    this.sessionIdleTtlMs = options.sessionIdleTtlMs ?? DEFAULT_SESSION_IDLE_TTL_MS
    this.maxCachedSessions = options.maxCachedSessions ?? DEFAULT_MAX_CACHED_SESSIONS
    this.onModelsUpdated = options.onModelsUpdated
    this.disposed = false
  }

  providerInfo(provider) {
    return { id: provider, name: 'Antigravity ACP' }
  }

  clearIdleTimer(sessionId) {
    const timer = this.idleTimers.get(sessionId)
    if (!timer) return
    clearTimeout(timer)
    this.idleTimers.delete(sessionId)
  }

  retireSessions(sessions) {
    if (!sessions.length) return
    const closing = Promise.allSettled(sessions.map(session => session.close()))
    this.retiring.add(closing)
    void closing.then(() => { this.retiring.delete(closing) })
  }

  retireAllSessions() {
    for (const sessionId of this.idleTimers.keys()) this.clearIdleTimer(sessionId)
    const sessions = [...this.sessions.values()]
    this.sessions.clear()
    this.retireSessions(sessions)
  }

  touchSession(sessionId, session) {
    this.sessions.delete(sessionId)
    this.sessions.set(sessionId, session)
  }

  scheduleIdleEviction(sessionId, session) {
    this.clearIdleTimer(sessionId)
    if (this.disposed || !(this.sessionIdleTtlMs > 0 && Number.isFinite(this.sessionIdleTtlMs))) return
    const timer = setTimeout(() => {
      this.idleTimers.delete(sessionId)
      if ((this.activePrompts.get(sessionId) ?? 0) > 0) return
      if (this.sessions.get(sessionId) === session) {
        this.sessions.delete(sessionId)
        this.retireSessions([session])
      }
    }, this.sessionIdleTtlMs)
    timer.unref?.()
    this.idleTimers.set(sessionId, timer)
  }

  evictExcessSessions(protectedSessionId) {
    if (!(this.maxCachedSessions >= 0) || !Number.isFinite(this.maxCachedSessions)) return
    while (this.sessions.size > this.maxCachedSessions) {
      let evicted = false
      for (const [candidateId, candidateSession] of this.sessions) {
        if (candidateId === protectedSessionId && this.maxCachedSessions > 0) continue
        if ((this.activePrompts.get(candidateId) ?? 0) > 0) continue
        this.clearIdleTimer(candidateId)
        this.sessions.delete(candidateId)
        this.retireSessions([candidateSession])
        evicted = true
        break
      }
      if (!evicted) break
    }
  }

  invalidateDiscovery() {
    this.configGeneration += 1
    this.lastConfig = snapshotConfig(this.config)
    this.catalog = undefined
    this.discovery = undefined
    this.preferFreshDiscovery = false
    this.clearDiscoveredContextWindows()
    this.retireAllSessions()
  }

  clearDiscoveredContextWindows() {
    this.discoveredContextWindows.clear()
    void this.store?.clearContextWindows?.()?.catch?.(error => {
      this.ctx.logger?.warn?.(`antigravity-native: failed to clear cached model context windows: ${String(error)}`)
    })
  }

  effectiveContextWindow(model, config) {
    if (config.contextWindow !== undefined) return config.contextWindow
    return this.discoveredContextWindows.get(model)
      ?? this.store?.getContextWindow?.(model)
      ?? DEFAULT_CONTEXT_WINDOW
  }

  recordContextWindow(model, size, agent) {
    if (!model || !Number.isSafeInteger(size) || size <= 0) return
    const current = this.discoveredContextWindows.get(model) ?? this.store?.getContextWindow?.(model)
    this.discoveredContextWindows.set(model, size)
    let explicitOverride = false
    try {
      explicitOverride = snapshotConfig(this.config).contextWindow !== undefined
    } catch {
      explicitOverride = true
    }
    if (!explicitOverride && agent?.session && typeof agent.session.requestContext === 'function' && typeof agent.session.append === 'function') {
      try {
        const previous = agent.session.requestContext()
        if (previous && previous.provider === PROVIDER && previous.model === model && previous.contextWindow !== size) {
          agent.session.append('request/context', { ...previous, contextWindow: size })
        }
      } catch (error) {
        this.ctx.logger?.warn?.(`antigravity-native: failed to update session request/context window: ${String(error)}`)
      }
    }
    if (current === size) return
    void this.store?.putContextWindow?.(model, size)?.catch?.(error => {
      this.ctx.logger?.warn?.(`antigravity-native: failed to persist model context window: ${String(error)}`)
    })
    if (this.disposed || explicitOverride) return
    this.onModelsUpdated?.()
  }

  /** Apply only the invalidations required by changed configuration fields. */
  syncConfig() {
    const next = snapshotConfig(this.config)
    const prev = this.lastConfig
    this.lastConfig = next
    if (!ALL_CONFIG_KEYS.some(key => next[key] !== prev[key])) {
      return { changed: false, replaceModels: false }
    }
    this.configGeneration += 1
    const restartAll = RESTART_CONFIG_KEYS.some(key => next[key] !== prev[key])
    const restartBridge = BRIDGE_CONFIG_KEYS.some(key => next[key] !== prev[key])
    const discoveryChanged = DISCOVERY_CONFIG_KEYS.some(key => next[key] !== prev[key])
    const resetCatalog = restartAll || discoveryChanged
    if (resetCatalog) {
      this.catalog = undefined
      this.discovery = undefined
      this.preferFreshDiscovery = discoveryChanged && !restartAll
      if (restartAll) this.clearDiscoveredContextWindows()
    }
    if (restartAll || restartBridge) {
      this.retireAllSessions()
    } else {
      for (const session of this.sessions.values()) session.config = next
    }
    return {
      changed: true,
      replaceModels: resetCatalog || next.contextWindow !== prev.contextWindow,
    }
  }

  assertGeneration(generation) {
    if (this.disposed) throw failure('Antigravity adapter has been disposed.', 'ACP_DISPOSED')
    if (generation !== this.configGeneration) {
      throw failure('Antigravity settings changed while preparing this request. Prepare it again before dispatch.', 'ACP_CONFIG_CHANGED')
    }
  }

  assertDeployment(config) {
    if (!config.allowNonLocalhost && !isLocalDeployment(this.ctx)) {
      throw failure('Antigravity is disabled on a non-localhost DSH listener. Enable Allow non-localhost deployments in Settings → Antigravity first.', 'ACP_NON_LOCALHOST_DISABLED')
    }
  }

  inputModalitiesFor(supportsImage) {
    return supportsImage && this.ctx.get('attachments') ? ['text', 'image'] : ['text']
  }

  imageRequestTarget(_provider, _model, image) {
    const maxBytes = Number.isSafeInteger(image?.bytes) && image.bytes > 0
      ? Math.min(image.bytes, MAX_SINGLE_IMAGE_BYTES)
      : MAX_SINGLE_IMAGE_BYTES
    return {
      width: image.width,
      height: image.height,
      maxBytes,
    }
  }

  reusableDiscoverySession(config) {
    if (this.preferFreshDiscovery) return undefined
    for (const session of this.sessions.values()) {
      if (!session?.process || session.disconnected) continue
      if (session.config?.binaryPath !== config.binaryPath
        || session.config?.sandbox !== config.sandbox
        || session.config?.autoApproveTools !== config.autoApproveTools) continue
      if (Array.isArray(session.configOptions) && session.configOptions.some(option => option.id === 'model')) {
        return session
      }
    }
    return undefined
  }

  async discover(config = snapshotConfig(this.config)) {
    this.assertDeployment(config)
    if (this.catalog) return this.catalog
    const generation = this.configGeneration
    const liveSession = this.reusableDiscoverySession(config)
    if (liveSession) {
      const catalog = catalogFromSession(liveSession)
      if (generation === this.configGeneration) this.catalog = catalog
      return catalog
    }
    this.discovery ??= (async () => {
      const session = await NativeAcpSession.start({
        runtime: this.ctx.subprocess,
        config,
        agent: undefined,
        approval: undefined,
        cwd: resolveDiscoveryWorkspace(config),
      })
      try {
        return catalogFromSession(session)
      } finally {
        await session.close()
      }
    })()
    const discovery = this.discovery
    try {
      const catalog = await discovery
      if (generation === this.configGeneration && this.discovery === discovery) {
        this.catalog = catalog
        this.preferFreshDiscovery = false
      }
      return catalog
    } catch (error) {
      if (this.discovery === discovery) this.discovery = undefined
      throw classify(error)
    }
  }

  async listModels(provider) {
    const { models, supportsImage } = await this.discover()
    const inputModalities = this.inputModalitiesFor(supportsImage)
    return models.map(model => ({ ...model, provider, inputModalities }))
  }

  async resolveModel(provider, model) {
    const config = snapshotConfig(this.config)
    const { models, reasoning, supportsImage } = await this.discover(config)
    const selected = models.find(candidate => candidate.id === model)
    return {
      provider,
      id: model,
      name: selected?.name ?? model,
      inputModalities: this.inputModalitiesFor(supportsImage),
      context: { contextWindow: this.effectiveContextWindow(model, config) },
      reasoning,
    }
  }

  async prepareCall(provider, model, signal) {
    const generation = this.configGeneration
    const config = snapshotConfig(this.config)
    const resolved = await this.resolveModel(provider, model, signal)
    this.assertGeneration(generation)
    return {
      model: resolved,
      stream: options => this.streamWithConfig(options, config, generation),
    }
  }

  async *utility(options, config, generation) {
    this.assertGeneration(generation)
    if (options.purpose === 'session-title' && !config.generateTitle) {
      throw failure('Antigravity title generation is disabled. DSH will keep its fallback title.', 'ACP_TITLE_DISABLED')
    }
    const session = await NativeAcpSession.start({
      runtime: this.ctx.subprocess,
      config,
      agent: undefined,
      approval: undefined,
      cwd: resolveDiscoveryWorkspace(config),
      onContextWindow: (model, size) => this.recordContextWindow(model, size),
    })
    try {
      this.assertGeneration(generation)
      await session.applySelection(options.model, options.reasoningEffort)
      this.assertGeneration(generation)
      const prompt = utilityPrompt(options)
      if (Buffer.byteLength(prompt, 'utf8') > config.maxPromptBytes) {
        throw failure('The Antigravity utility request is too large. Shorten the conversation or utility input.', 'ACP_PROMPT_TOO_LARGE')
      }
      yield* session.prompt(prompt, options.signal)
    } finally {
      await session.close()
    }
  }

  stream(options) {
    return this.streamWithConfig(options, snapshotConfig(this.config), this.configGeneration)
  }

  async *streamWithConfig(options, config, generation) {
    this.assertGeneration(generation)
    this.assertDeployment(config)
    if (options.purpose === 'compaction') {
      throw failure('DSH compaction is not supported for an Antigravity-bound Session. Start a new Session instead.', 'ACP_UNSUPPORTED_PURPOSE')
    }
    if (options.purpose !== undefined || options.sessionId === undefined) {
      yield* this.utility(options, config, generation)
      return
    }
    const sessionId = options.sessionId
    const agent = this.ctx.agents.get(sessionId)
    if (!agent) throw failure('The DSH Session is not active. Reopen it before using Antigravity.', 'ACP_SESSION_UNAVAILABLE')
    const cwd = this.ctx.workingDirectory.get(agent.session)
    const userMessages = options.messages.filter(isHumanMessage)
    let binding = await this.store.get(sessionId)
    this.assertGeneration(generation)
    let session = this.sessions.get(sessionId)
    if (!binding && userMessages.length !== 1) {
      throw failure('An existing DSH Session cannot switch to Antigravity. Start a new Session instead.', 'ACP_MODEL_FAMILY_LOCKED')
    }
    if (binding && binding.cwd !== cwd) {
      throw failure('The workspace of an Antigravity-bound Session cannot change. Start a new Session in the other directory.', 'ACP_WORKSPACE_CHANGED')
    }
    const previousCount = binding?.forwardedUserCount ?? 0
    if (userMessages.length < previousCount) {
      throw failure('Editing, forking, regeneration and compaction are disabled for Antigravity-bound Sessions.', 'ACP_HISTORY_DIVERGED')
    }
    if (previousCount > 0 && messageSignature(userMessages[previousCount - 1]) !== binding.lastUserSignature) {
      throw failure('The DSH history no longer matches the agy history. Start a new Antigravity Session instead.', 'ACP_HISTORY_DIVERGED')
    }
    // User-role messages appended since the newest forwarded human turn. DSH
    // wakes a bound Session after a turn with host context injections (settled
    // child notices, relayed agent messages, refreshed time/memory snapshots);
    // they carry no human input, so they must not become an agy prompt of
    // their own and must not enter the Antigravity conversation at all.
    const pending = pendingUserMessages(options.messages, previousCount)
    const pendingHumanMessages = pending.filter(isHumanMessage)
    if (!pending.length) {
      // No new human turn and no new host context: this is a retry of a prompt
      // agy already received, which could re-run side-effecting tools.
      throw failure('This message was already sent to Antigravity. Retry is disabled to prevent duplicate tool execution.', 'ACP_DUPLICATE_PROMPT')
    }
    if (!pendingHumanMessages.length) {
      // Host context arrived with no human input. End the turn instead of
      // prompting agy: driving the agent from host-generated input would make
      // this harness a programmatic prompt source, and forwarding the context
      // would present host data to agy as if the user had written it.
      yield { type: 'finish', reason: { kind: 'stop' } }
      return
    }
    this.activePrompts.set(sessionId, (this.activePrompts.get(sessionId) ?? 0) + 1)
    this.clearIdleTimer(sessionId)
    try {
      session = await this.acquireSession({ sessionId, agent, cwd, binding, config, generation })
      if (hasActiveImages(pendingHumanMessages) && !session.promptCapabilities?.image) {
        throw failure('This Antigravity CLI version does not support image attachments.', 'ACP_IMAGE_UNSUPPORTED')
      }
      let promptBlocks
      try {
        promptBlocks = await buildPromptBlocks(pendingHumanMessages, {
          attachments: this.ctx.get('attachments'),
          imageTarget: ref => this.imageRequestTarget(options.provider, options.model, ref),
          signal: options.signal,
        })
      } catch (error) {
        if (error instanceof LlmError) throw error
        if (options.signal?.aborted) throw failure('Antigravity generation was cancelled.', 'ABORTED')
        throw failure('Could not read an attached image from DSH storage.', 'ACP_ATTACHMENT_READ_FAILED')
      }
      this.assertGeneration(generation)
      if (!promptBlocks.length) throw failure('Enter a text message or attach an image before using Antigravity.', 'ACP_EMPTY_PROMPT')
      try {
        await session.applySelection(options.model, options.reasoningEffort)
        this.assertGeneration(generation)
        binding = {
          agySessionId: session.sessionId,
          cwd,
          forwardedUserCount: previousCount + pendingHumanMessages.length,
          lastUserSignature: messageSignature(pendingHumanMessages.at(-1)),
        }
        await this.store.put(sessionId, binding)
        this.assertGeneration(generation)
        yield* session.prompt(promptBlocks, options.signal)
      } catch (error) {
        throw classify(error)
      }
    } finally {
      this.releaseSessionPrompt(sessionId, session)
    }
  }

  async acquireSession({ sessionId, agent, cwd, binding, config, generation }) {
    let session = this.sessions.get(sessionId)
    if (!session?.process || session.disconnected) {
      if (session) {
        this.sessions.delete(sessionId)
        await session.close()
      }
      const route = parseSubagentRoute(config.subagentRoute)
      let bridge
      if (route) {
        try {
          if (!isLocalDeployment(this.ctx)) throw new Error('Native DSH delegation requires a loopback-only DSH listener.')
          bridge = await openSubagentBridge({ ctx: this.ctx, agent, route })
        } catch (error) {
          throw failure(`Native DSH delegation is unavailable: ${error.message}`, 'ACP_SUBAGENTS_UNAVAILABLE')
        }
      }
      try {
        session = await NativeAcpSession.start({
          runtime: this.ctx.subprocess,
          config,
          agent,
          approval: this.ctx.get('approval'),
          cwd,
          sessionId: binding?.agySessionId,
          bridge,
          onContextWindow: (model, size, activeAgent) => this.recordContextWindow(model, size, activeAgent),
          estimateMessage: message => this.ctx.get('tokenMeter')?.estimateMessage?.(message),
          onDisconnect: exitedSession => {
            if (this.sessions.get(sessionId) === exitedSession) {
              this.clearIdleTimer(sessionId)
              this.sessions.delete(sessionId)
            }
          },
        })
        this.assertGeneration(generation)
      } catch (error) {
        await session?.close()
        throw classify(error)
      }
      this.touchSession(sessionId, session)
      this.evictExcessSessions(sessionId)
    } else {
      this.touchSession(sessionId, session)
    }
    return session
  }

  releaseSessionPrompt(sessionId, session) {
    const remaining = (this.activePrompts.get(sessionId) ?? 1) - 1
    if (remaining > 0) {
      this.activePrompts.set(sessionId, remaining)
      return
    }
    this.activePrompts.delete(sessionId)
    if (session && this.sessions.get(sessionId) === session) {
      if (session.disconnected || !session.process) {
        this.sessions.delete(sessionId)
      } else {
        this.touchSession(sessionId, session)
        this.scheduleIdleEviction(sessionId, session)
      }
    }
    this.evictExcessSessions(sessionId)
  }

  async compactSession(agent, rawInput = '', signal) {
    if (typeof rawInput === 'string' && rawInput.trim().length > 0) {
      return { kind: 'error', text: 'Usage: /compact (no arguments)' }
    }
    if (signal?.aborted) return { kind: 'error', text: 'Antigravity compaction cancelled.' }
    const config = snapshotConfig(this.config)
    const generation = this.configGeneration
    try {
      this.assertGeneration(generation)
      this.assertDeployment(config)
    } catch (error) {
      return { kind: 'error', text: error.message }
    }
    const sessionId = agent.session?.id ?? agent.id
    const binding = await this.store.get(sessionId)
    if (!binding) {
      return { kind: 'success', text: 'No Antigravity conversation history to compact yet.' }
    }
    const cwd = this.ctx.workingDirectory.get(agent.session)
    if (binding.cwd !== cwd) {
      return { kind: 'error', text: 'The workspace of an Antigravity-bound Session cannot change. Start a new Session in the other directory.' }
    }

    const run = async operationSignal => {
      if (operationSignal?.aborted) return { kind: 'error', text: 'Antigravity compaction cancelled.' }
      if ((this.activePrompts.get(sessionId) ?? 0) > 0) {
        return { kind: 'error', text: 'Antigravity compaction is unavailable while a turn is running.' }
      }
      this.activePrompts.set(sessionId, (this.activePrompts.get(sessionId) ?? 0) + 1)
      this.clearIdleTimer(sessionId)
      let session
      try {
        session = await this.acquireSession({ sessionId, agent, cwd, binding, config, generation })
        const selection = agent.model?.current?.()
        if (selection?.provider === PROVIDER && selection.model) {
          await session.applySelection(selection.model, selection.reasoningEffort)
          this.assertGeneration(generation)
        }
        const result = await session.compact(operationSignal)
        if (operationSignal?.aborted || result.stopReason === 'cancelled') {
          return { kind: 'error', text: 'Antigravity compaction cancelled.' }
        }
        if (result.stopReason !== 'end_turn') {
          return { kind: 'error', text: `Antigravity compaction ended without completing (${result.stopReason}).` }
        }
        return { kind: 'success', text: formatCompactSummary(result) }
      } catch (error) {
        if (operationSignal?.aborted) return { kind: 'error', text: 'Antigravity compaction cancelled.' }
        const classified = classify(error)
        return { kind: 'error', text: classified.message }
      } finally {
        this.releaseSessionPrompt(sessionId, session)
      }
    }

    if (typeof agent.runMaintenance === 'function') {
      try {
        return await agent.runMaintenance(agentSignal => {
          const combined = signal ? AbortSignal.any([agentSignal, signal]) : agentSignal
          return run(combined)
        })
      } catch (error) {
        if (signal?.aborted) return { kind: 'error', text: 'Antigravity compaction cancelled.' }
        if (/already has active work/i.test(error?.message ?? '')) {
          return { kind: 'error', text: 'Antigravity compaction is unavailable while a turn is running.' }
        }
        return { kind: 'error', text: error?.message || 'Antigravity compaction failed.' }
      }
    }
    return run(signal)
  }

  async dispose() {
    this.disposed = true
    this.configGeneration += 1
    for (const sessionId of this.idleTimers.keys()) this.clearIdleTimer(sessionId)
    const sessions = [...this.sessions.values()]
    this.sessions.clear()
    await Promise.allSettled([
      ...sessions.map(session => session.close()),
      ...this.retiring,
    ])
    this.retiring.clear()
    await this.store.close()
  }
}
