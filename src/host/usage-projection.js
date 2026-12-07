import { z } from 'zod'
import { PROVIDER } from './adapter.js'

export const ANTIGRAVITY_USAGE_PROJECTION_KEY = 'antigravityNativeUsage'
export const ANTIGRAVITY_TURN_USAGE_PROJECTION_KEY = 'antigravityNativeTurnUsage'

const countSchema = z.number().int().nonnegative()

const totalsSchema = z.object({
  uncachedInputTokens: countSchema,
  outputTokens: countSchema,
  cacheReadTokens: countSchema,
  cacheWriteTokens: countSchema,
}).strict()

const stateSchema = z.object({
  totals: totalsSchema,
  hasUsage: z.boolean(),
  last: z.object({
    turn: countSchema,
    step: countSchema,
    buckets: totalsSchema,
  }).nullable(),
}).strict()

const viewSchema = totalsSchema.nullable()

const routeSchema = z.object({
  provider: z.string().min(1),
  model: z.string().min(1),
}).strict()

const turnEntrySchema = z.object({
  uncachedInputTokens: countSchema,
  outputTokens: countSchema,
  totalTokens: countSchema,
  cacheReadTokens: countSchema.optional(),
  cacheWriteTokens: countSchema.optional(),
  reasoningTokens: countSchema.optional(),
  route: routeSchema.optional(),
}).strict()

const turnMapSchema = z.record(z.string(), turnEntrySchema)

const turnStateSchema = z.object({
  entries: turnMapSchema,
  hasEntries: z.boolean(),
}).strict()

const turnViewSchema = turnMapSchema.nullable()

function isCount(value) {
  return typeof value === 'number' && Number.isSafeInteger(value) && value >= 0 && !Object.is(value, -0)
}

function zeroBuckets() {
  return {
    uncachedInputTokens: 0,
    outputTokens: 0,
    cacheReadTokens: 0,
    cacheWriteTokens: 0,
  }
}

function isValidUsage(usage) {
  if (!usage || typeof usage !== 'object') return false
  if (!isCount(usage.inputTokens) || !isCount(usage.outputTokens)) return false
  if (usage.cacheReadTokens !== undefined && !isCount(usage.cacheReadTokens)) return false
  if (usage.cacheWriteTokens !== undefined && !isCount(usage.cacheWriteTokens)) return false
  if (usage.reasoningTokens !== undefined && (!isCount(usage.reasoningTokens) || usage.reasoningTokens > usage.outputTokens)) return false
  if (usage.totalTokens !== undefined && !isCount(usage.totalTokens)) return false
  return true
}

function isBilledUsage(usage) {
  if (!isValidUsage(usage)) return false
  // Distinguish real billed usage from a context-only fallback chunk (emitted when
  // agy sends usage_update without PromptResponse.usage, which has outputTokens === 0
  // and no totalTokens / cache buckets).
  return usage.totalTokens !== undefined
    || usage.cacheReadTokens !== undefined
    || usage.cacheWriteTokens !== undefined
    || usage.outputTokens > 0
}

function billedUsageOf(event) {
  const stream = event.data?.stream
  if (Array.isArray(stream)) {
    const usages = []
    for (const record of stream) {
      if (record?.type === 'chunk' && record.chunk?.type === 'usage' && record.chunk.usage) {
        usages.push(record.chunk.usage)
      }
    }
    if (usages.length >= 2) {
      return isValidUsage(usages[0]) ? usages[0] : undefined
    }
    if (usages.length === 1) {
      return isBilledUsage(usages[0]) ? usages[0] : undefined
    }
  }
  return isBilledUsage(event.data?.usage) ? event.data.usage : undefined
}

function bucketsFrom(usage) {
  return {
    uncachedInputTokens: usage.inputTokens,
    outputTokens: usage.outputTokens,
    cacheReadTokens: usage.cacheReadTokens ?? 0,
    cacheWriteTokens: usage.cacheWriteTokens ?? 0,
  }
}

function bucketsEqual(left, right) {
  return left.uncachedInputTokens === right.uncachedInputTokens
    && left.outputTokens === right.outputTokens
    && left.cacheReadTokens === right.cacheReadTokens
    && left.cacheWriteTokens === right.cacheWriteTokens
}

function addReplacing(totals, previous, next) {
  return {
    uncachedInputTokens: totals.uncachedInputTokens - (previous?.uncachedInputTokens ?? 0) + next.uncachedInputTokens,
    outputTokens: totals.outputTokens - (previous?.outputTokens ?? 0) + next.outputTokens,
    cacheReadTokens: totals.cacheReadTokens - (previous?.cacheReadTokens ?? 0) + next.cacheReadTokens,
    cacheWriteTokens: totals.cacheWriteTokens - (previous?.cacheWriteTokens ?? 0) + next.cacheWriteTokens,
  }
}

/**
 * Durable whole-session billed token totals for Antigravity-backed Sessions.
 *
 * Antigravity emits two usage chunks per turn: the first carries the unmodified
 * `PromptResponse.usage` (all internal tool steps summed, with true cache counts),
 * while the last carries the context-pressure sample for `ContextMeter`. This
 * projection folds the first chunk so the composer usage pill reports true
 * cumulative tokens and weighted cache-hit ratio without inflating `ContextMeter`.
 */
export const antigravityUsageProjectionDefinition = {
  key: ANTIGRAVITY_USAGE_PROJECTION_KEY,
  stateVersion: 1,
  stateSchema,
  init: () => ({ totals: zeroBuckets(), hasUsage: false, last: null }),
  apply: (state, event) => {
    if (event.type === 'llm/retry-started') {
      return state.last?.turn === event.data?.turn && state.last.step === event.data?.step
        ? { ...state, last: null }
        : state
    }
    if (event.type !== 'assistant/message') return state
    if (event.data?.message?.source?.provider !== PROVIDER) return state
    const sample = billedUsageOf(event)
    if (!sample) return state
    const turn = event.data.turn
    const step = event.data.step
    if (!isCount(turn) || !isCount(step)) return state
    const buckets = bucketsFrom(sample)
    const previous = state.last !== null
      && state.last.turn === turn
      && state.last.step === step
      ? state.last.buckets
      : undefined
    if (previous !== undefined && bucketsEqual(previous, buckets) && state.hasUsage) return state
    return {
      totals: addReplacing(state.totals, previous, buckets),
      hasUsage: true,
      last: { turn, step, buckets },
    }
  },
  wire: {
    viewSchema,
    view: state => (state.hasUsage ? state.totals : null),
    summary: false,
  },
}

function turnEntryFrom(sample, source) {
  const knownPrompt = sample.inputTokens
    + (sample.cacheReadTokens ?? 0)
    + (sample.cacheWriteTokens ?? 0)
  const derivedTotal = knownPrompt + sample.outputTokens
  const totalTokens = sample.totalTokens !== undefined && sample.totalTokens >= derivedTotal
    ? sample.totalTokens
    : derivedTotal
  const route = typeof source?.provider === 'string' && source.provider.length > 0
    && typeof source?.model === 'string' && source.model.length > 0
    ? { provider: source.provider, model: source.model }
    : undefined
  return {
    uncachedInputTokens: sample.inputTokens,
    outputTokens: sample.outputTokens,
    totalTokens,
    ...(sample.cacheReadTokens !== undefined ? { cacheReadTokens: sample.cacheReadTokens } : {}),
    ...(sample.cacheWriteTokens !== undefined ? { cacheWriteTokens: sample.cacheWriteTokens } : {}),
    ...(sample.reasoningTokens !== undefined ? { reasoningTokens: sample.reasoningTokens } : {}),
    ...(route !== undefined ? { route } : {}),
  }
}

/**
 * Durable per-message billed token disclosure for Antigravity-backed Sessions.
 *
 * Indexes the first (unmodified `PromptResponse.usage`) chunk of each Antigravity
 * `assistant/message` by its durable `message.id` so the client's
 * `conversation.chat.assistant-actions` pill can disclose true multi-step turn totals
 * while DSH's built-in `TurnUsagePanel` stays hidden on context-aligned chunks.
 */
export const antigravityTurnUsageProjectionDefinition = {
  key: ANTIGRAVITY_TURN_USAGE_PROJECTION_KEY,
  stateVersion: 1,
  stateSchema: turnStateSchema,
  init: () => ({ entries: {}, hasEntries: false }),
  apply: (state, event) => {
    if (event.type !== 'assistant/message') return state
    const message = event.data?.message
    if (message?.source?.provider !== PROVIDER) return state
    const messageId = message.id
    if (typeof messageId !== 'string' || messageId.length === 0) return state
    const sample = billedUsageOf(event)
    if (!sample) return state
    const entry = turnEntryFrom(sample, message.source)
    return {
      entries: { ...state.entries, [messageId]: entry },
      hasEntries: true,
    }
  },
  wire: {
    viewSchema: turnViewSchema,
    view: state => (state.hasEntries ? state.entries : null),
    summary: false,
  },
}
