import assert from 'node:assert/strict'
import test from 'node:test'
import { PROVIDER } from '../src/host/adapter.js'
import { ModelFamilyGuard } from '../src/host/model-family-guard.js'

function fixture(initialProvider, initialModel, options = {}) {
  const initial = { provider: initialProvider, model: initialModel }
  const events = options.events ? [...options.events] : [{ type: 'model/selection', data: initial }]
  let header = options.committed === false
    ? undefined
    : (options.header ?? { config: initial })
  const selected = []
  const warnings = []
  const saved = []
  const listeners = {}
  const agent = {
    id: 'session-1',
    options: initial,
    session: {
      id: 'session-1',
      snapshotEvents: () => events,
      requestHeader: () => header,
    },
    model: {
      select(selection) {
        selected.push(selection)
        events.push({ type: 'model/selection', data: selection })
      },
    },
    inject: message => warnings.push(message),
    ctx: {
      on: (name, listener) => {
        listeners[name] = listener
        return () => {}
      },
      effect: callback => {
        callback()
        return () => {}
      },
    },
  }
  let created
  const ctx = {
    agentDefaultModel: {
      saveSelection: async selection => { saved.push(selection) },
    },
    logger: { warn: () => {} },
    on: (name, listener) => {
      if (name === 'agent/created') created = listener
      return () => {}
    },
    effect: callback => callback(),
  }
  new ModelFamilyGuard(ctx, options.store).install()
  created({ agent })
  return {
    agent,
    events,
    listeners,
    selected,
    warnings,
    saved,
    commitHeader(selection) {
      header = { config: selection }
      const event = { type: 'request/header', data: { header } }
      events.push(event)
      listeners['session/event'](agent.session, event)
    },
    selectModel(selection) {
      const event = { type: 'model/selection', data: selection }
      events.push(event)
      listeners['session/event'](agent.session, event)
    },
  }
}

test('allows free cross-family switching on an empty Session before the first message is sent', async () => {
  const { selectModel, commitHeader, listeners, selected, warnings, saved } = fixture(PROVIDER, 'gemini-4', {
    committed: false,
    events: [{ type: 'model/selection', data: { provider: PROVIDER, model: 'gemini-4' } }],
  })

  // Switch from Antigravity to DSH-native before sending anything.
  selectModel({ provider: 'deepseek', model: 'deepseek-chat' })
  assert.equal(selected.length, 0)
  assert.equal(warnings.length, 0)
  assert.equal(saved.length, 0)

  // First message with DSH-native model is allowed through pre-step.
  const decision = await listeners['agent/pre-step'](
    { modelSelection: { provider: 'deepseek', model: 'deepseek-chat' } },
    async () => ({ kind: 'enter', messages: [] }),
  )
  assert.equal(decision.kind, 'enter')

  // Once the first request header commits the Session to DSH-native, switching back to Antigravity is blocked.
  commitHeader({ provider: 'deepseek', model: 'deepseek-chat' })
  selectModel({ provider: PROVIDER, model: 'gemini-4' })
  assert.equal(selected.at(-1).provider, 'deepseek')
  assert.equal(selected.at(-1).model, 'deepseek-chat')
  assert.equal(warnings.length, 1)
  assert.throws(
    () => listeners['agent/pre-step'](
      { modelSelection: { provider: PROVIDER, model: 'gemini-4' } },
      async () => ({ kind: 'enter', messages: [] }),
    ),
    error => error.code === 'ACP_MODEL_FAMILY_LOCKED',
  )
})

test('allows switching from default DSH-native to Antigravity on an empty Session before the first message', async () => {
  const { selectModel, commitHeader, listeners, selected, warnings } = fixture('deepseek', 'deepseek-chat', {
    committed: false,
    events: [],
  })

  selectModel({ provider: PROVIDER, model: 'gemini-4' })
  assert.equal(selected.length, 0)
  assert.equal(warnings.length, 0)

  const decision = await listeners['agent/pre-step'](
    { modelSelection: { provider: PROVIDER, model: 'gemini-4' } },
    async () => ({ kind: 'enter', messages: [] }),
  )
  assert.equal(decision.kind, 'enter')

  commitHeader({ provider: PROVIDER, model: 'gemini-4' })
  selectModel({ provider: 'deepseek', model: 'deepseek-chat' })
  assert.equal(selected.at(-1).provider, PROVIDER)
  assert.equal(selected.at(-1).model, 'gemini-4')
  assert.equal(warnings.length, 1)
})

test('restores a committed DSH-native Session after an invalid Antigravity selection and blocks its use', async () => {
  const { selectModel, listeners, selected, warnings, saved } = fixture('deepseek', 'deepseek-chat')
  selectModel({ provider: PROVIDER, model: 'model-a' })
  assert.equal(selected.at(-1).provider, 'deepseek')
  assert.equal(selected.at(-1).model, 'deepseek-chat')
  assert.equal(saved.at(-1).provider, 'deepseek')
  assert.equal(warnings.length, 1)
  assert.throws(
    () => listeners['agent/pre-step']({ modelSelection: { provider: PROVIDER, model: 'model-a' } }, async () => ({ kind: 'enter', messages: [] })),
    error => error.code === 'ACP_MODEL_FAMILY_LOCKED',
  )
})

test('allows model changes within Antigravity and rejects a native model on the same committed Session', async () => {
  const { selectModel, listeners, selected, warnings } = fixture(PROVIDER, 'model-a')
  selectModel({ provider: PROVIDER, model: 'model-b' })
  assert.equal(selected.length, 0)
  assert.equal(warnings.length, 0)
  const decision = await listeners['agent/pre-step'](
    { modelSelection: { provider: PROVIDER, model: 'model-b' } },
    async () => ({ kind: 'enter', messages: [] }),
  )
  assert.equal(decision.kind, 'enter')
  assert.throws(
    () => listeners['agent/pre-step']({ modelSelection: { provider: 'deepseek', model: 'deepseek-chat' } }, async () => ({ kind: 'enter', messages: [] })),
    error => error.code === 'ACP_MODEL_FAMILY_LOCKED',
  )
  assert.equal(selected.at(-1).provider, PROVIDER)
  assert.equal(selected.at(-1).model, 'model-b')
})

test('locks an Antigravity Session from a persisted binding even without a request header', async () => {
  const store = { get: id => id === 'session-1' ? { agySessionId: 'agy-1', cwd: '/tmp', forwardedUserCount: 1, lastUserSignature: 'sig' } : undefined }
  const { selectModel, listeners, selected, warnings } = fixture(PROVIDER, 'model-a', {
    committed: false,
    store,
  })
  selectModel({ provider: 'deepseek', model: 'deepseek-chat' })
  assert.equal(selected.at(-1).provider, PROVIDER)
  assert.equal(selected.at(-1).model, 'model-a')
  assert.equal(warnings.length, 1)
  assert.throws(
    () => listeners['agent/pre-step']({ modelSelection: { provider: 'deepseek', model: 'deepseek-chat' } }, async () => ({ kind: 'enter', messages: [] })),
    error => error.code === 'ACP_MODEL_FAMILY_LOCKED',
  )
})
