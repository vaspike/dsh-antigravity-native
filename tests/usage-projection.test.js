import assert from 'node:assert/strict'
import test from 'node:test'
import { PROVIDER } from '../src/host/adapter.js'
import {
  ANTIGRAVITY_TURN_USAGE_PROJECTION_KEY,
  ANTIGRAVITY_USAGE_PROJECTION_KEY,
  antigravityTurnUsageProjectionDefinition,
  antigravityUsageProjectionDefinition,
} from '../src/host/usage-projection.js'

function assistantEvent({ id = 'msg-1', turn, step, provider = PROVIDER, model = 'gemini-4-neon', usage, stream }) {
  return {
    type: 'assistant/message',
    data: {
      turn,
      step,
      message: {
        id,
        role: 'assistant',
        content: [{ type: 'text', text: 'ok' }],
        source: { kind: 'model', provider, model },
      },
      ...(usage !== undefined ? { usage } : {}),
      stream,
    },
  }
}

test('antigravityUsageProjectionDefinition folds true billed usage from multi-chunk streams and ignores non-Antigravity sessions', () => {
  const def = antigravityUsageProjectionDefinition
  assert.equal(def.key, ANTIGRAVITY_USAGE_PROJECTION_KEY)
  assert.equal(def.wire.summary, false)

  let state = def.init()
  assert.equal(def.wire.view(state), null)
  assert.equal(def.wire.viewSchema.parse(def.wire.view(state)), null)

  // Non-Antigravity sessions leave state reference untouched and view null.
  const other = assistantEvent({
    turn: 1,
    step: 1,
    provider: 'deepseek',
    usage: { inputTokens: 100, outputTokens: 20, cacheReadTokens: 500, totalTokens: 620 },
    stream: [{ type: 'chunk', time: 1, chunk: { type: 'usage', usage: { inputTokens: 100, outputTokens: 20, cacheReadTokens: 500, totalTokens: 620 } } }],
  })
  assert.equal(def.apply(state, other), state)

  // Turn 1: two usage chunks — first is real multi-step billed totals, second is context pressure.
  const turn1 = assistantEvent({
    turn: 1,
    step: 1,
    usage: { inputTokens: 13577, outputTokens: 1033 },
    stream: [
      {
        type: 'chunk',
        time: 10,
        chunk: {
          type: 'usage',
          usage: {
            inputTokens: 8737,
            outputTokens: 1033,
            cacheReadTokens: 27624,
            cacheWriteTokens: 0,
            reasoningTokens: 767,
            totalTokens: 37394,
          },
        },
      },
      {
        type: 'chunk',
        time: 11,
        chunk: {
          type: 'usage',
          usage: { inputTokens: 13577, outputTokens: 1033 },
        },
      },
    ],
  })
  state = def.apply(state, turn1)
  assert.deepEqual(def.wire.view(state), {
    uncachedInputTokens: 8737,
    outputTokens: 1033,
    cacheReadTokens: 27624,
    cacheWriteTokens: 0,
  })
  assert.deepEqual(def.stateSchema.parse(state), state)
  assert.deepEqual(def.wire.viewSchema.parse(def.wire.view(state)), {
    uncachedInputTokens: 8737,
    outputTokens: 1033,
    cacheReadTokens: 27624,
    cacheWriteTokens: 0,
  })

  // Turn 2: legacy single-chunk billed usage (e.g. 0.2.5 logs) still accumulates accurately.
  const turn2 = assistantEvent({
    turn: 2,
    step: 1,
    usage: { inputTokens: 2176, outputTokens: 23, cacheReadTokens: 8541, cacheWriteTokens: 12, totalTokens: 10752 },
    stream: [
      {
        type: 'chunk',
        time: 20,
        chunk: {
          type: 'usage',
          usage: { inputTokens: 2176, outputTokens: 23, cacheReadTokens: 8541, cacheWriteTokens: 12, totalTokens: 10752 },
        },
      },
    ],
  })
  state = def.apply(state, turn2)
  assert.deepEqual(def.wire.view(state), {
    uncachedInputTokens: 8737 + 2176,
    outputTokens: 1033 + 23,
    cacheReadTokens: 27624 + 8541,
    cacheWriteTokens: 12,
  })

  // Context-only fallback chunk (no PromptResponse.usage, outputTokens 0, no cache/total) is ignored.
  const contextOnly = assistantEvent({
    turn: 3,
    step: 1,
    usage: { inputTokens: 15000, outputTokens: 0 },
    stream: [{ type: 'chunk', time: 30, chunk: { type: 'usage', usage: { inputTokens: 15000, outputTokens: 0 } } }],
  })
  assert.equal(def.apply(state, contextOnly), state)

  // Retry resets replacement slot so a retried step adds rather than replaces.
  const beforeRetry = state
  state = def.apply(state, { type: 'llm/retry-started', data: { turn: 2, step: 1 } })
  assert.equal(state.last, null)
  state = def.apply(state, turn2)
  assert.equal(state.totals.uncachedInputTokens, beforeRetry.totals.uncachedInputTokens + 2176)
})

test('antigravityTurnUsageProjectionDefinition indexes per-message billed usage and ignores non-Antigravity sessions', () => {
  const def = antigravityTurnUsageProjectionDefinition
  assert.equal(def.key, ANTIGRAVITY_TURN_USAGE_PROJECTION_KEY)
  assert.equal(def.wire.summary, false)

  let state = def.init()
  assert.equal(def.wire.view(state), null)
  assert.equal(def.wire.viewSchema.parse(def.wire.view(state)), null)

  // Non-Antigravity messages are ignored.
  const nativeMsg = assistantEvent({
    id: 'msg-native',
    turn: 1,
    step: 1,
    provider: 'deepseek',
    usage: { inputTokens: 100, outputTokens: 20, totalTokens: 120 },
    stream: [{ type: 'chunk', time: 1, chunk: { type: 'usage', usage: { inputTokens: 100, outputTokens: 20, totalTokens: 120 } } }],
  })
  assert.equal(def.apply(state, nativeMsg), state)

  // Antigravity multi-step turn indexes the unmodified first usage chunk by message.id.
  const agyTurn = assistantEvent({
    id: 'msg-agy-1',
    turn: 1,
    step: 1,
    model: 'gemini-4-neon',
    usage: { inputTokens: 13577, outputTokens: 1033 },
    stream: [
      {
        type: 'chunk',
        time: 10,
        chunk: {
          type: 'usage',
          usage: {
            inputTokens: 8737,
            outputTokens: 1033,
            cacheReadTokens: 27624,
            cacheWriteTokens: 0,
            reasoningTokens: 767,
            totalTokens: 37394,
          },
        },
      },
      {
        type: 'chunk',
        time: 11,
        chunk: {
          type: 'usage',
          usage: { inputTokens: 13577, outputTokens: 1033 },
        },
      },
    ],
  })
  state = def.apply(state, agyTurn)
  const expected = {
    'msg-agy-1': {
      uncachedInputTokens: 8737,
      outputTokens: 1033,
      totalTokens: 37394,
      cacheReadTokens: 27624,
      cacheWriteTokens: 0,
      reasoningTokens: 767,
      route: { provider: PROVIDER, model: 'gemini-4-neon' },
    },
  }
  assert.deepEqual(def.wire.view(state), expected)
  assert.deepEqual(def.stateSchema.parse(state), state)
  assert.deepEqual(def.wire.viewSchema.parse(def.wire.view(state)), expected)

  // Context-only fallback chunk without billed totals is ignored.
  const contextOnly = assistantEvent({
    id: 'msg-agy-2',
    turn: 2,
    step: 1,
    usage: { inputTokens: 15000, outputTokens: 0 },
    stream: [{ type: 'chunk', time: 20, chunk: { type: 'usage', usage: { inputTokens: 15000, outputTokens: 0 } } }],
  })
  assert.equal(def.apply(state, contextOnly), state)
})
