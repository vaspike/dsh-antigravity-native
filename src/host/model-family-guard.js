import { createUserMessage, LlmError } from '@deepseek-ai/dsh-llm'
import { PROVIDER } from './adapter.js'

function familyOf(selection) {
  return selection.provider === PROVIDER ? 'antigravity' : 'dsh'
}

function selectionFromOptions(options) {
  if (!options?.provider || !options?.model) return undefined
  return {
    provider: options.provider,
    model: options.model,
    ...(options.reasoningEffort === undefined ? {} : { reasoningEffort: options.reasoningEffort }),
  }
}

function selectionFromHeader(header) {
  const config = header?.config
  if (!config?.provider || !config?.model) return undefined
  return {
    provider: config.provider,
    model: config.model,
    ...(header.adapterDefaults?.reasoningEffort === true || config.reasoningEffort === undefined
      ? {}
      : { reasoningEffort: config.reasoningEffort }),
  }
}

function latestSameFamilySelection(events, family, ignoredEvent) {
  for (let index = events.length - 1; index >= 0; index -= 1) {
    const event = events[index]
    if (event === ignoredEvent || event?.type !== 'model/selection') continue
    if (event.data?.provider && event.data?.model && familyOf(event.data) === family) {
      return event.data
    }
  }
  return undefined
}

function committedFamilyState(agent, store, ignoredEvent) {
  const events = agent.session.snapshotEvents?.() ?? []
  const headerSelection = selectionFromHeader(agent.session.requestHeader?.())
  if (headerSelection) {
    const family = familyOf(headerSelection)
    return {
      family,
      lastValid: latestSameFamilySelection(events, family, ignoredEvent) ?? headerSelection,
    }
  }

  const sessionId = agent.session?.id ?? agent.id
  if (sessionId && store?.get?.(sessionId)) {
    const family = 'antigravity'
    const fallback = latestSameFamilySelection(events, family, ignoredEvent)
      ?? (agent.options?.provider === PROVIDER ? selectionFromOptions(agent.options) : undefined)
    if (fallback) return { family, lastValid: fallback }
  }

  const committedTurnIndex = events.findIndex(event =>
    event?.type === 'assistant/message' || event?.type === 'assistant/attempt')
  if (committedTurnIndex >= 0) {
    let priorSelection
    for (let index = committedTurnIndex - 1; index >= 0; index -= 1) {
      const event = events[index]
      if (event !== ignoredEvent && event?.type === 'model/selection' && event.data?.provider && event.data?.model) {
        priorSelection = event.data
        break
      }
    }
    const base = priorSelection ?? selectionFromOptions(agent.options)
    if (base) {
      const family = familyOf(base)
      return {
        family,
        lastValid: latestSameFamilySelection(events, family, ignoredEvent) ?? base,
      }
    }
  }

  return undefined
}

/** Restores illegal cross-family selections and rejects them before every model step once a Session has committed to a model family. */
export class ModelFamilyGuard {
  constructor(ctx, store) {
    this.ctx = ctx
    this.store = store
    this.states = new Map()
  }

  install() {
    const attach = agent => {
      if (!agent || this.states.has(agent.id)) return
      const state = { family: undefined, lastValid: undefined }
      this.states.set(agent.id, state)
      const syncCommitted = ignoredEvent => {
        if (state.family !== undefined) return true
        const committed = committedFamilyState(agent, this.store, ignoredEvent)
        if (!committed) return false
        state.family = committed.family
        state.lastValid = committed.lastValid
        return true
      }
      const dispose = agent.ctx.effect(() => {
        agent.ctx.on('session/event', (session, event) => {
          if (session !== agent.session) return
          if (event.type === 'request/header') {
            const selection = selectionFromHeader(event.data?.header ?? agent.session.requestHeader?.())
            if (selection) {
              state.family ??= familyOf(selection)
              if (familyOf(selection) === state.family) state.lastValid = selection
            }
            return
          }
          if (event.type !== 'model/selection') return
          if (!syncCommitted(event)) return
          const selected = event.data
          if (familyOf(selected) !== state.family) {
            const restored = state.lastValid
            agent.model.select(restored)
            state.lastValid = restored
            void this.ctx.agentDefaultModel.saveSelection(restored).catch(error => {
              this.ctx.logger.warn(`antigravity-native: failed to restore the default model: ${String(error)}`)
            })
            agent.inject(createUserMessage({
              content: [{
                type: 'text',
                text: `This Session is bound to ${state.family === 'antigravity' ? 'Antigravity' : 'DSH-native models'}. Restored ${restored.provider}/${restored.model}. Start a new Session to use ${familyOf(selected) === 'antigravity' ? 'Antigravity' : 'a DSH-native model'}.`,
              }],
              source: { kind: 'antigravity-native' },
            }))
            return
          }
          state.lastValid = selected
        })
        agent.ctx.on('agent/pre-step', ({ modelSelection }, next) => {
          if (!syncCommitted()) return next()
          if (familyOf(modelSelection) !== state.family) {
            const restored = state.lastValid
            agent.model.select(restored)
            void this.ctx.agentDefaultModel.saveSelection(restored).catch(error => {
              this.ctx.logger.warn(`antigravity-native: failed to restore the default model: ${String(error)}`)
            })
            throw new LlmError(
              `This Session is bound to ${state.family === 'antigravity' ? 'Antigravity' : 'DSH-native models'}; restored ${restored.provider}/${restored.model}. Start a new Session to use another model family.`,
              'ACP_MODEL_FAMILY_LOCKED',
            )
          }
          return next()
        })
        agent.ctx.on('agent/disposed', () => {
          this.states.delete(agent.id)
        })
      })
      this.ctx.effect(() => () => dispose())
    }

    for (const agent of this.ctx.agents?.list?.() ?? []) attach(agent)
    this.ctx.on('agent/created', ({ agent }) => attach(agent))
  }
}
