import { z } from 'zod'
import { PROVIDER } from './adapter.js'

export const ANTIGRAVITY_USAGE_PROJECTION_KEY = 'antigravityNativeUsage'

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
