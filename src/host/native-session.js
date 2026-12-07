import { AcpProcess } from './acp-process.js'
import { EventMapper, finishReason } from './event-mapper.js'
import {
  buildContextPressureUsage,
  estimateAssistantBlocksTokens,
  normalizeAcpUsage,
  optionValues,
} from './model-utils.js'

const cancelledPermission = { outcome: { outcome: 'cancelled' } }

/** One persistent agy session bound to a native DSH Session. */
export class NativeAcpSession {
  constructor({ runtime, config, agent, approval, session, process, cwd, bridge, onContextWindow, estimateMessage }) {
    this.runtime = runtime
    this.config = config
    this.agent = agent
    this.approval = approval
    this.sessionId = session.sessionId
    this.cwd = cwd
    this.configOptions = session.configOptions ?? []
    this.promptCapabilities = process.promptCapabilities
    this.process = process
    this.bridge = bridge
    this.onContextWindow = onContextWindow
    this.estimateMessage = estimateMessage
    this.inTurn = false
    this.lastUsage = undefined
    this.disconnected = undefined
    this.activeUpdate = undefined
  }

  get currentModel() {
    return this.configOptions.find(option => option.id === 'model')?.currentValue
  }

  #observeUsageUpdate(update) {
    if (update?.sessionUpdate !== 'usage_update') return undefined
    const used = typeof update.used === 'number' && Number.isSafeInteger(update.used) && update.used >= 0 && !Object.is(update.used, -0)
      ? update.used
      : undefined
    const size = typeof update.size === 'number' && Number.isSafeInteger(update.size) && update.size > 0
      ? update.size
      : undefined
    if (size !== undefined) this.onContextWindow?.(this.currentModel, size, this.inTurn ? this.agent : undefined)
    if (used !== undefined || size !== undefined) {
      this.lastUsage = {
        used: used ?? this.lastUsage?.used,
        size: size ?? this.lastUsage?.size,
      }
      return { used, size }
    }
    return undefined
  }

  static async start({ runtime, config, agent, approval, cwd, sessionId, bridge, onDisconnect, onContextWindow, estimateMessage }) {
    let session
    let process
    try {
      process = await AcpProcess.start({
        runtime,
        config,
        cwd,
        onUpdate: params => session?.handleUpdate(params),
        onPermission: params => session ? session.onPermission(params) : cancelledPermission,
        onExit: () => {
          if (session) {
            session.disconnected = new Error('Antigravity disconnected')
            onDisconnect?.(session)
          }
          void bridge?.close().catch(() => {})
        },
      })
      const mcpServers = bridge ? [bridge.mcpServer] : []
      const response = sessionId
        ? await process.resumeSession(sessionId, cwd, mcpServers)
        : await process.newSession(cwd, mcpServers)
      session = new NativeAcpSession({
        runtime, config, agent, approval, session: response, process, cwd, bridge, onContextWindow, estimateMessage,
      })
      return session
    } catch (error) {
      await Promise.allSettled([process?.dispose(), bridge?.close()])
      throw error
    }
  }

  handleUpdate(params) {
    if (params.sessionId === this.sessionId) this.activeUpdate?.(params)
  }

  async onPermission(request) {
    const update = this.activeUpdate
    const signal = this.promptSignal
    if (!update || request.sessionId !== this.sessionId || signal?.aborted) return cancelledPermission
    try {
      const outcome = await this.approval?.request({
        agent: this.agent,
        toolName: request.toolCall.kind || 'antigravity',
        callId: request.toolCall.toolCallId,
        reason: request.toolCall.title,
        signal,
      })
      if (this.activeUpdate !== update || signal?.aborted) return cancelledPermission
      const denied = outcome === 'rejected' || outcome === 'unavailable' || outcome === undefined
      if (denied) this.permissionDenied = true
      const kind = outcome === 'allowed-once' ? 'allow_once' : denied ? 'reject_once' : undefined
      const option = kind && request.options.find(option => option.kind === kind)
      if (option) return { outcome: { outcome: 'selected', optionId: option.optionId } }
    } catch {
      return cancelledPermission
    }
    return cancelledPermission
  }

  async applySelection(model, effort) {
    if (model) {
      const option = this.configOptions.find(candidate => candidate.id === 'model')
      if (!option || !optionValues(option).includes(model)) {
        throw new Error(`Antigravity model is unavailable: ${model}`)
      }
      if (option.currentValue !== model) {
        const result = await this.process.setConfigOption(this.sessionId, option.id, model)
        this.configOptions = result.configOptions ?? this.configOptions
      }
    }
    if (effort) {
      const option = this.configOptions.find(candidate => candidate.category === 'thought_level')
      if (!option || !optionValues(option).includes(effort)) {
        throw new Error(`Antigravity thinking level is unavailable: ${effort}`)
      }
      if (option.currentValue !== effort) {
        const result = await this.process.setConfigOption(this.sessionId, option.id, effort)
        this.configOptions = result.configOptions ?? this.configOptions
      }
    }
  }

  async *prompt(input, signal) {
    if (!this.process) throw new Error('Antigravity process is unavailable')
    if (this.activeUpdate) throw new Error('Antigravity prompt is already running')
    const endBridgePrompt = this.bridge?.beginPrompt(signal)
    const mapper = new EventMapper({ showToolUpdates: this.config?.showToolUpdates !== false })
    const queue = []
    let wake
    let done = false
    let stop = ''
    let resultUsage
    let turnUsed
    let failure
    this.promptSignal = signal
    this.permissionDenied = false
    this.inTurn = true
    this.activeUpdate = params => {
      if (params.sessionId !== this.sessionId || done) return
      const observed = this.#observeUsageUpdate(params.update)
      if (observed?.used !== undefined) turnUsed = observed.used
      queue.push(...mapper.update(params.update))
      wake?.()
    }
    const pending = this.process.prompt(this.sessionId, input, signal).then(
      result => {
        stop = result.stopReason
        resultUsage = result.usage
        done = true
        wake?.()
      },
      error => {
        failure = error
        done = true
        wake?.()
      },
    )
    try {
      while (!done || queue.length) {
        while (queue.length) {
          if (signal?.aborted) throw new Error('Antigravity generation was interrupted')
          yield queue.shift()
        }
        if (this.disconnected) throw this.disconnected
        if (!done) {
          await new Promise(resolve => { wake = resolve })
          wake = undefined
        }
      }
      if (failure) throw failure
      await pending
      const finalizedBlocks = []
      for (const chunk of mapper.end()) {
        if (chunk.type === 'block-end' && chunk.block) finalizedBlocks.push(chunk.block)
        yield chunk
      }
      let reason = finishReason(stop)
      if (!mapper.hasText && this.permissionDenied && (stop === 'end_turn' || stop === 'cancelled')) {
        reason = { kind: 'error', failure: {
          code: 'ACP_PERMISSION_DENIED',
          message: 'DSH denied an Antigravity tool request and agy ended without a reply. A permission preset whose approval policy is "never" rejects every agy tool request; enable Auto-approve Antigravity tools in Settings → Antigravity, or use a preset that asks.',
        } }
      } else if (!mapper.hasText && stop === 'end_turn') {
        reason = { kind: 'error', failure: { code: 'ACP_EMPTY_RESPONSE', message: 'Antigravity returned an empty response.' } }
      }
      if (reason.kind !== 'error') {
        const billedUsage = normalizeAcpUsage(resultUsage)
        if (billedUsage) yield { type: 'usage', usage: billedUsage }
        if (turnUsed !== undefined && turnUsed > 0) {
          let replyEstimate
          if (typeof this.estimateMessage === 'function') {
            try {
              replyEstimate = this.estimateMessage({ role: 'assistant', content: finalizedBlocks })
            } catch {
              replyEstimate = undefined
            }
          }
          if (typeof replyEstimate !== 'number' || !Number.isSafeInteger(replyEstimate) || replyEstimate < 0) {
            replyEstimate = estimateAssistantBlocksTokens(finalizedBlocks)
          }
          const contextUsage = buildContextPressureUsage(turnUsed, replyEstimate, billedUsage?.outputTokens ?? 0)
          if (contextUsage) yield { type: 'usage', usage: contextUsage }
        }
      }
      yield { type: 'finish', reason }
    } finally {
      this.inTurn = false
      this.activeUpdate = undefined
      this.promptSignal = undefined
      endBridgePrompt?.()
      if (!done || signal?.aborted) {
        const process = this.process
        if (process) {
          await process.cancel(this.sessionId).catch(error => { this.disconnected ??= error })
          await this.close()
        }
      }
    }
  }

  async compact(signal) {
    if (!this.process) throw new Error('Antigravity process is unavailable')
    if (this.activeUpdate) throw new Error('Antigravity prompt is already running')
    const before = this.lastUsage ? { ...this.lastUsage } : undefined
    let done = false
    let afterUsed
    let afterSize
    let text = ''
    this.promptSignal = signal
    this.permissionDenied = false
    this.inTurn = true
    this.activeUpdate = params => {
      if (params.sessionId !== this.sessionId || done) return
      const observed = this.#observeUsageUpdate(params.update)
      if (observed?.used !== undefined) afterUsed = observed.used
      if (observed?.size !== undefined) afterSize = observed.size
      if (params.update?.sessionUpdate === 'agent_message_chunk' && params.update.content?.type === 'text') {
        text += params.update.content.text ?? ''
      }
    }
    try {
      const result = await this.process.prompt(this.sessionId, '/compact', signal)
      done = true
      const used = afterUsed ?? this.lastUsage?.used
      const size = afterSize ?? this.lastUsage?.size
      return {
        stopReason: result.stopReason,
        before,
        after: { used, size },
        usage: normalizeAcpUsage(result.usage),
        text: text.trim(),
      }
    } finally {
      this.activeUpdate = undefined
      this.promptSignal = undefined
      if (!done || signal?.aborted) {
        const process = this.process
        if (process) {
          await process.cancel(this.sessionId).catch(error => { this.disconnected ??= error })
          await this.close()
        }
      }
    }
  }

  async close() {
    const process = this.process
    this.process = undefined
    await Promise.all([process?.dispose(), this.bridge?.close()])
  }
}
