import assert from 'node:assert/strict'
import test from 'node:test'
import { PROVIDER } from '../src/host/adapter.js'
import { AntigravityCompactCommand } from '../src/host/compact-command.js'

function createFakeAgent(id, initialSelection) {
  let selection = initialSelection
  let header
  const listeners = new Map()
  const registered = new Map()
  let fiberDisposals = 0
  const session = {
    id,
    requestHeader: () => header,
  }
  const agent = {
    id,
    session,
    options: initialSelection,
    model: { current: () => selection },
    ctx: {
      on: (event, fn) => {
        if (!listeners.has(event)) listeners.set(event, new Set())
        listeners.get(event).add(fn)
        return () => listeners.get(event)?.delete(fn)
      },
      inject: (services, apply) => {
        assert.deepEqual(services, ['commands'])
        const disposers = []
        apply({
          commands: {
            register: def => {
              registered.set(def.name, def)
              const dispose = () => {
                if (registered.get(def.name) === def) registered.delete(def.name)
              }
              disposers.push(dispose)
              return dispose
            },
          },
        })
        return {
          dispose: async () => {
            fiberDisposals += 1
            for (const dispose of disposers.splice(0)) dispose()
          },
        }
      },
    },
    emitSessionEvent(event) {
      if (event.type === 'model/selection') selection = event.data
      if (event.type === 'request/header') header = event.data.header
      for (const fn of [...(listeners.get('session/event') ?? [])]) fn(session, event)
    },
    emitDisposed() {
      for (const fn of [...(listeners.get('agent/disposed') ?? [])]) fn()
    },
    registeredCommands: registered,
    get fiberDisposals() { return fiberDisposals },
  }
  return agent
}

test('shadows /compact only for Antigravity agents and tracks model changes on unbound sessions', async () => {
  const createdListeners = new Set()
  const effects = []
  const compactCalls = []
  const bindings = new Map()
  const agyAgent = createFakeAgent('s-agy', { provider: PROVIDER, model: 'model-a' })
  const dshAgent = createFakeAgent('s-dsh', { provider: 'deepseek', model: 'deepseek-chat' })

  const ctx = {
    agents: { list: () => [agyAgent] },
    on: (event, fn) => {
      if (event === 'agent/created') createdListeners.add(fn)
      return () => createdListeners.delete(fn)
    },
    effect: fn => { effects.push(fn()) },
  }
  const adapter = {
    compactSession: async (agent, rawInput, signal) => {
      compactCalls.push({ id: agent.id, rawInput, aborted: signal?.aborted ?? false })
      return { kind: 'success', text: 'ok' }
    },
  }
  const store = { get: id => bindings.get(id) }

  const cmd = new AntigravityCompactCommand(ctx, adapter, store)
  cmd.install()

  // Existing Antigravity agent immediately gets the scoped /compact shadow.
  assert(agyAgent.registeredCommands.has('compact'))
  const res = await agyAgent.registeredCommands.get('compact').handler({
    agent: agyAgent,
    rawInput: '',
    signal: new AbortController().signal,
  })
  assert.deepEqual(res, { kind: 'success', text: 'ok' })
  assert.deepEqual(compactCalls, [{ id: 's-agy', rawInput: '', aborted: false }])

  // Newly created DSH-native agent does NOT get the scoped shadow.
  for (const fn of createdListeners) fn({ agent: dshAgent })
  assert.equal(dshAgent.registeredCommands.has('compact'), false)

  // Switching an unbound session to Antigravity installs the shadow; switching back removes it.
  dshAgent.emitSessionEvent({ type: 'model/selection', data: { provider: PROVIDER, model: 'model-a' } })
  assert(dshAgent.registeredCommands.has('compact'))
  dshAgent.emitSessionEvent({ type: 'model/selection', data: { provider: 'deepseek', model: 'deepseek-chat' } })
  assert.equal(dshAgent.registeredCommands.has('compact'), false)
  assert.equal(dshAgent.fiberDisposals, 1)

  // Once bound in BindingStore, the Antigravity shadow stays active even across lifecycle cleanup.
  bindings.set('s-agy', { agySessionId: 'agy-1' })
  agyAgent.emitDisposed()
  assert.equal(agyAgent.registeredCommands.has('compact'), false)

  for (const dispose of effects) await dispose()
})
