import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import test from 'node:test'
import vm from 'node:vm'

function find(node, predicate) {
  if (node === null || typeof node !== 'object') return undefined
  if (predicate(node)) return node
  for (const child of node.children ?? []) {
    const match = find(child, predicate)
    if (match) return match
  }
  return undefined
}

async function loadClient() {
  let definition
  const source = await readFile(new URL('../src/client/index.js', import.meta.url), 'utf8')
  vm.runInNewContext(source, {
    window: { __ModuleLoader__: { load: value => { definition = value } } },
    document: { body: { nodeName: 'BODY' } },
  })
  const hooks = []
  let hookIndex = 0
  const React = {
    createElement: (type, props, ...children) => {
      const { key: _key, ...rest } = props ?? {}
      return {
        type,
        props: rest,
        children: children.flat(Infinity).filter(child => child !== null && child !== undefined && child !== false),
      }
    },
    useState: initial => {
      const index = hookIndex++
      if (!(index in hooks)) hooks[index] = typeof initial === 'function' ? initial() : initial
      return [hooks[index], value => { hooks[index] = typeof value === 'function' ? value(hooks[index]) : value }]
    },
    useRef: initial => ({ current: initial }),
    useEffect: () => {},
  }
  const ReactDOM = { createPortal: (node, container) => ({ node, container }) }
  const entry = definition.factory(name => {
    if (name === 'react-dom') return ReactDOM
    if (name !== 'react') throw new Error(`Unexpected module request: ${name}`)
    return React
  })
  return {
    definition,
    plugin: { ...entry, apply: ctx => entry.apply({ inject: () => {}, ...ctx }) },
    beginRender: () => { hookIndex = 0 },
  }
}

const acceptedValue = {
  generateTitle: true,
  showToolUpdates: true,
  binaryPath: 'agy',
  discoveryWorkspace: '/tmp/discovery',
  sandbox: true,
  autoApproveTools: false,
  allowNonLocalhost: false,
  requestTimeoutMs: 30000,
  stopGraceMs: 5000,
  contextWindow: 110000,
  maxPromptBytes: 180000,
}

function mountEditor(registration, ReactHooks, value = acceptedValue, writable = true) {
  let snapshot = { status: 'ready', value, writable, revision: 7 }
  return (update = {}) => {
    snapshot = { ...snapshot, ...update }
    const section = registration.component({
      ...registration.inject(),
      useSettings: selector => selector(snapshot),
    })
    const editor = find(section, node => node.type?.name === 'Editor')
    assert(editor, 'Settings section must render its editor')
    assert.equal(editor.props.key, undefined, 'Revision changes must not remount the draft editor')
    ReactHooks.beginRender()
    return editor.type(editor.props)
  }
}

test('client registers an independent localized settings section and disposes it', async () => {
  const { definition, plugin } = await loadClient()
  assert.equal(definition.id, 'dsh-antigravity-native')
  assert.deepEqual([...plugin.inject], ['slots', 'locale', 'configForms'])
  const registrations = new Map()
  const active = new Map()
  let registrationDisposer
  const form = { mutate: async () => true }
  const chatForm = { getSnapshot: () => ({ value: { performanceUsage: 'detailed' } }) }
  const effects = []
  const ctx = {
    locale: {
      register: () => () => {},
      bind: () => key => key === 'nav' ? 'Antigravity' : key,
    },
    configForms: {
      get: id => {
        if (id === 'antigravity-native') return form
        if (id === 'chat') return chatForm
        assert.fail(`Unexpected configForms namespace: ${id}`)
      },
      whileServed: (namespaces, register) => {
        assert.deepEqual([...namespaces], ['antigravity-native'])
        registrationDisposer = register()
        return () => registrationDisposer()
      },
    },
    slots: {
      inject: (_name, register) => register(),
      register: (options, component) => {
        const slotKey = options.id ? `${options.name}:${options.id}` : options.name
        registrations.set(slotKey, { ...options, component })
        active.set(slotKey, true)
        return () => { active.set(slotKey, false) }
      },
    },
    effect: effect => { effects.push(effect()) },
  }
  plugin.apply(ctx)
  const registration = registrations.get('settings.section:antigravity-native')
  assert.equal(registration.name, 'settings.section')
  assert.equal(registration.id, 'antigravity-native')
  assert.equal(registration.label(), 'Antigravity')
  assert.equal(registration.inject().hooks.settings, form)
  assert.equal(active.get('settings.section:antigravity-native'), true)
  assert.equal(active.get('conversation.composer.dock:usage'), true)
  assert.equal(active.get('conversation.composer.dock:antigravity-quota'), true)
  assert.equal(active.get('conversation.chat.assistant-actions:antigravity-turn-usage'), true)
  for (const dispose of effects.reverse()) dispose()
  assert.equal(active.get('settings.section:antigravity-native'), false)
  assert.equal(active.get('conversation.composer.dock:usage'), false)
  assert.equal(active.get('conversation.composer.dock:antigravity-quota'), false)
  assert.equal(active.get('conversation.chat.assistant-actions:antigravity-turn-usage'), false)
})

test('settings editor disables only discovery editing when titles are off', async () => {
  const { plugin, beginRender } = await loadClient()
  let registration
  const form = { mutate: async () => true }
  plugin.apply({
    locale: { register: () => () => {}, bind: () => key => key },
    configForms: { get: () => form, whileServed: (_namespaces, register) => register() },
    slots: {
      inject: (_name, register) => register(),
      register: (options, component) => { registration = { ...options, component }; return () => {} },
    },
    effect: effect => effect(),
  })
  const render = mountEditor(registration, { beginRender })
  let tree = render()
  let discovery = find(tree, node => node.props?.id === 'antigravity-discoveryWorkspace')
  assert.equal(discovery.props.disabled, false)
  assert.equal(discovery.props.readOnly, false)
  const titleSwitch = find(tree, node => node.props?.id === 'antigravity-generateTitle')
  assert.equal(titleSwitch.props.checked, true)
  const switchControl = find(titleSwitch.type(titleSwitch.props), node => node.props?.role === 'switch')
  switchControl.props.onClick()
  tree = render()
  discovery = find(tree, node => node.props?.id === 'antigravity-discoveryWorkspace')
  assert.equal(discovery.props.disabled, false)
  assert.equal(discovery.props.readOnly, true)
  assert.equal(discovery.props.value, '/tmp/discovery')
  assert.equal(discovery.props.hint, 'discoveryWorkspaceLockedHint')
  const binary = find(tree, node => node.props?.id === 'antigravity-binaryPath')
  assert.equal(binary.props.disabled, false)
  for (const key of ['requestTimeoutMs', 'stopGraceMs', 'contextWindow', 'maxPromptBytes']) {
    assert(find(tree, node => node.props?.id === `antigravity-${key}`), `Missing numeric field ${key}`)
  }
  assert(find(tree, node => node.props?.id === 'antigravity-sandbox'))
  const approveSwitch = find(tree, node => node.props?.id === 'antigravity-autoApproveTools')
  assert(approveSwitch)
  assert.equal(approveSwitch.props.checked, false)
  const toolSwitch = find(tree, node => node.props?.id === 'antigravity-showToolUpdates')
  assert(toolSwitch)
  assert.equal(toolSwitch.props.checked, true)
  const remoteSwitch = find(tree, node => node.props?.id === 'antigravity-allowNonLocalhost')
  assert(remoteSwitch)
  assert.equal(remoteSwitch.props.checked, false)
  tree = render({ writable: false })
  discovery = find(tree, node => node.props?.id === 'antigravity-discoveryWorkspace')
  assert.equal(discovery.props.readOnly, true)
  assert.equal(discovery.props.disabled, false)
  const readOnlyBinary = find(tree, node => node.props?.id === 'antigravity-binaryPath')
  assert.equal(readOnlyBinary.props.readOnly, true)
  assert.equal(readOnlyBinary.props.disabled, false)
  const lockedSwitch = find(tree, node => node.props?.id === 'antigravity-sandbox')
  assert.equal(lockedSwitch.props.disabled, true)
})

test('settings save writes changed fields and leaves the discovery path untouched', async () => {
  const { plugin, beginRender } = await loadClient()
  let registration
  const calls = []
  const form = {
    mutate: async (ops, revision) => { calls.push({ ops, revision }); return true },
  }
  plugin.apply({
    locale: { register: () => () => {}, bind: () => key => key },
    configForms: { get: () => form, whileServed: (_namespaces, register) => register() },
    slots: {
      inject: (_name, register) => register(),
      register: (options, component) => { registration = { ...options, component }; return () => {} },
    },
    effect: effect => effect(),
  })
  const render = mountEditor(registration, { beginRender })
  let tree = render()
  const titleSwitch = find(tree, node => node.props?.id === 'antigravity-generateTitle')
  find(titleSwitch.type(titleSwitch.props), node => node.props?.role === 'switch').props.onClick()
  tree = render()
  const submit = find(tree, node => node.type === 'button' && node.props?.type === 'submit')
  assert.equal(submit.props.disabled, false)
  tree.props.onSubmit({ preventDefault: () => {} })
  await new Promise(resolve => setImmediate(resolve))
  await new Promise(resolve => setImmediate(resolve))
  assert.equal(calls.length, 1)
  assert.equal(calls[0].revision, 7)
  assert.deepEqual(JSON.parse(JSON.stringify(calls[0].ops.find(op => op.path[0] === 'generateTitle'))), {
    op: 'set', path: ['generateTitle'], value: false,
  })
  assert.equal(calls[0].ops.some(op => op.path[0] === 'discoveryWorkspace'), false)
  assert.equal(calls[0].ops.length, 1)
})

test('a rejected save keeps drafts and retries with the recovered revision', async () => {
  const { plugin, beginRender } = await loadClient()
  let registration
  let accept = false
  const calls = []
  const form = {
    mutate: async (ops, revision) => { calls.push({ ops, revision }); return accept },
  }
  plugin.apply({
    locale: { register: () => () => {}, bind: () => key => key },
    configForms: { get: () => form, whileServed: (_namespaces, register) => register() },
    slots: {
      inject: (_name, register) => register(),
      register: (options, component) => { registration = { ...options, component }; return () => {} },
    },
    effect: effect => effect(),
  })
  const render = mountEditor(registration, { beginRender })
  let tree = render()
  const titleSwitch = find(tree, node => node.props?.id === 'antigravity-generateTitle')
  find(titleSwitch.type(titleSwitch.props), node => node.props?.role === 'switch').props.onClick()
  tree = render()
  tree.props.onSubmit({ preventDefault: () => {} })
  await new Promise(resolve => setImmediate(resolve))
  await new Promise(resolve => setImmediate(resolve))
  assert.equal(calls.length, 1)
  assert.equal(calls[0].revision, 7)
  tree = render({ revision: 8, value: { ...acceptedValue, binaryPath: '/usr/local/bin/agy' } })
  assert.equal(find(tree, node => node.props?.role === 'alert')?.children[0], 'saveFailed')
  const retainedTitle = find(tree, node => node.props?.id === 'antigravity-generateTitle')
  assert.equal(retainedTitle.props.checked, false)
  const retainedBinary = find(tree, node => node.props?.id === 'antigravity-binaryPath')
  assert.equal(retainedBinary.props.value, '/usr/local/bin/agy')
  accept = true
  tree.props.onSubmit({ preventDefault: () => {} })
  await new Promise(resolve => setImmediate(resolve))
  await new Promise(resolve => setImmediate(resolve))
  assert.equal(calls.length, 2)
  assert.equal(calls[1].revision, 8)
  assert.equal(calls[1].ops.find(op => op.path[0] === 'generateTitle').value, false)
  assert.equal(calls[1].ops.some(op => op.path[0] === 'binaryPath'), false)
  assert.equal(calls[1].ops.length, 1)
})

test('external updates merge with edits and expose same-field conflicts', async () => {
  const { plugin, beginRender } = await loadClient()
  let registration
  const calls = []
  const form = {
    mutate: async (ops, revision) => { calls.push({ ops, revision }); return true },
  }
  plugin.apply({
    locale: { register: () => () => {}, bind: () => key => key },
    configForms: { get: () => form, whileServed: (_namespaces, register) => register() },
    slots: {
      inject: (_name, register) => register(),
      register: (options, component) => { registration = { ...options, component }; return () => {} },
    },
    effect: effect => effect(),
  })
  const render = mountEditor(registration, { beginRender })
  let tree = render()
  const titleSwitch = find(tree, node => node.props?.id === 'antigravity-generateTitle')
  find(titleSwitch.type(titleSwitch.props), node => node.props?.role === 'switch').props.onClick()
  find(tree, node => node.props?.id === 'antigravity-binaryPath').props.onChange('/custom/agy')
  tree = render({
    revision: 8,
    value: { ...acceptedValue, binaryPath: '/external/agy', requestTimeoutMs: 45000 },
  })
  assert.equal(find(tree, node => node.props?.id === 'antigravity-generateTitle').props.checked, false)
  assert.equal(find(tree, node => node.props?.id === 'antigravity-binaryPath').props.value, '/custom/agy')
  assert.equal(find(tree, node => node.props?.id === 'antigravity-requestTimeoutMs').props.value, '45000')
  assert(find(tree, node => node.children?.includes('externalChange')), 'Same-field external change must be visible')
  tree.props.onSubmit({ preventDefault: () => {} })
  await new Promise(resolve => setImmediate(resolve))
  await new Promise(resolve => setImmediate(resolve))
  assert.equal(calls.length, 1)
  assert.equal(calls[0].revision, 8)
  assert.equal(calls[0].ops.length, 2)
  assert.equal(calls[0].ops.find(op => op.path[0] === 'binaryPath').value, '/custom/agy')
  assert.equal(calls[0].ops.some(op => op.path[0] === 'requestTimeoutMs'), false)
})

test('enabling title generation requires confirmation before staging a save', async () => {
  const { plugin, beginRender } = await loadClient()
  let registration
  const calls = []
  const form = {
    mutate: async (ops, revision) => { calls.push({ ops, revision }); return true },
  }
  plugin.apply({
    locale: { register: () => () => {}, bind: () => key => key },
    configForms: { get: () => form, whileServed: (_namespaces, register) => register() },
    slots: {
      inject: (_name, register) => register(),
      register: (options, component) => { registration = { ...options, component }; return () => {} },
    },
    effect: effect => effect(),
  })
  const render = mountEditor(registration, { beginRender }, { ...acceptedValue, generateTitle: false })
  let tree = render()
  let titleSwitch = find(tree, node => node.props?.id === 'antigravity-generateTitle')
  assert.equal(titleSwitch.props.checked, false)
  find(titleSwitch.type(titleSwitch.props), node => node.props?.role === 'switch').props.onClick()
  tree = render()
  titleSwitch = find(tree, node => node.props?.id === 'antigravity-generateTitle')
  assert.equal(titleSwitch.props.checked, false)
  let dialog = find(tree, node => node.type?.name === 'RiskDialog')
  assert(dialog, 'Opening title generation must present its risk dialog')
  assert.equal(dialog.props.kind, 'title')
  assert.equal(dialog.props.key, undefined)
  const titlePortal = dialog.type(dialog.props)
  assert.equal(find(titlePortal.node, node => node.type === 'h2')?.props?.id, 'antigravity-title-risk-title')
  assert.equal(find(titlePortal.node, node => node.type === 'h2')?.children[0], 'titleRiskTitle')
  assert(find(titlePortal.node, node => node.props?.['data-shortcut-modal'] === 'antigravity-title-risk'))
  dialog.props.onCancel()
  tree = render()
  assert.equal(find(tree, node => node.props?.id === 'antigravity-generateTitle').props.checked, false)
  assert.equal(find(tree, node => node.type?.name === 'RiskDialog'), undefined)
  titleSwitch = find(tree, node => node.props?.id === 'antigravity-generateTitle')
  find(titleSwitch.type(titleSwitch.props), node => node.props?.role === 'switch').props.onClick()
  tree = render()
  dialog = find(tree, node => node.type?.name === 'RiskDialog')
  dialog.props.onConfirm()
  tree = render()
  assert.equal(find(tree, node => node.props?.id === 'antigravity-generateTitle').props.checked, true)
  assert.equal(calls.length, 0, 'Confirmation alone must not write configuration')
  tree.props.onSubmit({ preventDefault: () => {} })
  await new Promise(resolve => setImmediate(resolve))
  await new Promise(resolve => setImmediate(resolve))
  assert.equal(calls.length, 1)
  assert.deepEqual([...calls[0].ops.map(op => op.path[0])], ['generateTitle'])
  assert.equal(calls[0].ops[0].value, true)
})

test('enabling auto-approval requires its own confirmation before staging a save', async () => {
  const { plugin, beginRender } = await loadClient()
  let registration
  const calls = []
  const form = {
    mutate: async (ops, revision) => { calls.push({ ops, revision }); return true },
  }
  plugin.apply({
    locale: { register: () => () => {}, bind: () => key => key },
    configForms: { get: () => form, whileServed: (_namespaces, register) => register() },
    slots: {
      inject: (_name, register) => register(),
      register: (options, component) => { registration = { ...options, component }; return () => {} },
    },
    effect: effect => effect(),
  })
  const render = mountEditor(registration, { beginRender }, { ...acceptedValue, autoApproveTools: false })
  let tree = render()
  let approveSwitch = find(tree, node => node.props?.id === 'antigravity-autoApproveTools')
  assert.equal(approveSwitch.props.checked, false)
  find(approveSwitch.type(approveSwitch.props), node => node.props?.role === 'switch').props.onClick()
  tree = render()
  assert.equal(find(tree, node => node.props?.id === 'antigravity-autoApproveTools').props.checked, false)
  let dialog = find(tree, node => node.type?.name === 'RiskDialog')
  assert(dialog, 'Enabling auto-approval must present its risk dialog')
  assert.equal(dialog.props.kind, 'approve')
  assert.equal(dialog.props.key, undefined)
  const approvePortal = dialog.type(dialog.props)
  assert.equal(find(approvePortal.node, node => node.type === 'h2')?.props?.id, 'antigravity-approve-risk-title')
  assert.equal(find(approvePortal.node, node => node.type === 'h2')?.children[0], 'approveRiskTitle')
  assert(find(approvePortal.node, node => node.props?.['data-shortcut-modal'] === 'antigravity-approve-risk'))
  dialog.props.onCancel()
  tree = render()
  assert.equal(find(tree, node => node.props?.id === 'antigravity-autoApproveTools').props.checked, false)
  assert.equal(find(tree, node => node.type?.name === 'RiskDialog'), undefined)
  assert.equal(calls.length, 0, 'Cancelling must not stage or write configuration')

  approveSwitch = find(tree, node => node.props?.id === 'antigravity-autoApproveTools')
  find(approveSwitch.type(approveSwitch.props), node => node.props?.role === 'switch').props.onClick()
  tree = render()
  dialog = find(tree, node => node.type?.name === 'RiskDialog')
  dialog.props.onConfirm()
  tree = render()
  assert.equal(find(tree, node => node.props?.id === 'antigravity-autoApproveTools').props.checked, true)
  assert.equal(calls.length, 0, 'Confirmation alone must not write configuration')
  tree.props.onSubmit({ preventDefault: () => {} })
  await new Promise(resolve => setImmediate(resolve))
  await new Promise(resolve => setImmediate(resolve))
  assert.equal(calls.length, 1)
  assert.deepEqual([...calls[0].ops.map(op => op.path[0])], ['autoApproveTools'])
  assert.equal(calls[0].ops[0].value, true)
})

async function loadClientWithEffects() {
  let definition
  const source = await readFile(new URL('../src/client/index.js', import.meta.url), 'utf8')
  vm.runInNewContext(source, {
    window: { __ModuleLoader__: { load: value => { definition = value } } },
  })
  const hooks = []
  const effects = []
  let hookIndex = 0
  const React = {
    createElement: (type, props, ...children) => {
      const { key: _key, ...rest } = props ?? {}
      return {
        type,
        props: rest,
        children: children.flat(Infinity).filter(child => child !== null && child !== undefined && child !== false),
      }
    },
    useState: initial => {
      const index = hookIndex++
      if (!(index in hooks)) hooks[index] = typeof initial === 'function' ? initial() : initial
      return [hooks[index], value => { hooks[index] = typeof value === 'function' ? value(hooks[index]) : value }]
    },
    useRef: initial => ({ current: initial }),
    useEffect: (fn, deps) => {
      const index = hookIndex++
      const prev = hooks[index]
      const changed = !prev || !deps || deps.some((dep, i) => dep !== prev.deps?.[i])
      if (changed) {
        hooks[index] = { deps, cleanup: prev?.cleanup }
        effects.push({ index, fn })
      }
    },
  }
  const ReactDOM = { createPortal: (node, container) => ({ node, container }) }
  const entry = definition.factory(name => {
    if (name === 'react-dom') return ReactDOM
    if (name !== 'react') throw new Error(`Unexpected module request: ${name}`)
    return React
  })
  return {
    plugin: entry,
    beginRender: () => { hookIndex = 0 },
    flushEffects: () => {
      while (effects.length > 0) {
        const next = effects.shift()
        hooks[next.index].cleanup?.()
        hooks[next.index].cleanup = next.fn()
      }
    },
  }
}

test('subagentRoute renders a filtered dropdown catalog, supports refresh/fallback, and falls back to text input', async () => {
  // 1. Without remote service, renders plain text input for backwards compatibility.
  {
    const { plugin, beginRender, flushEffects } = await loadClientWithEffects()
    let registration
    const form = { mutate: async () => true }
    plugin.apply({
      locale: { register: () => () => {}, bind: () => key => key },
      configForms: { get: () => form },
      slots: {
        inject: (_name, register) => register(),
        register: (options, component) => { registration = { ...options, component }; return () => {} },
      },
      effect: effect => effect(),
      inject: () => {},
    })
    const render = mountEditor(registration, { beginRender })
    const tree = render()
    const field = find(tree, node => node.props?.id === 'antigravity-subagentRoute')
    const rendered = field.type(field.props)
    flushEffects()
    const input = find(rendered, node => node.type === 'input' && node.props?.id === 'antigravity-subagentRoute')
    assert(input, 'Missing remote catalog must render a plain text input')
    assert.equal(find(rendered, node => node.type === 'select'), undefined)
  }

  // 2. With remote.session.modelCatalog, renders filtered dropdown, saves selected/unset, and handles manual toggle.
  {
    const { plugin, beginRender, flushEffects } = await loadClientWithEffects()
    let registration
    const calls = []
    const listeners = new Map()
    let catalogCallCount = 0
    const responses = [
      {
        ok: true,
        value: {
          groups: [
            {
              id: 'antigravity-native',
              name: 'Antigravity',
              models: [{ id: 'gemini-3-pro', name: 'Gemini 3 Pro' }],
            },
            {
              id: 'my-agy',
              name: 'Custom AGY',
              models: [{ id: 'agy-1', name: 'AGY 1' }],
            },
            {
              id: 'deepseek',
              name: 'DeepSeek',
              models: [
                { id: 'deepseek-chat', name: 'DeepSeek Chat' },
                { id: 'deepseek-reasoner', name: 'deepseek-reasoner' },
              ],
            },
          ],
          failures: [{ id: 'openai', name: 'OpenAI', message: 'timeout' }],
        },
      },
      {
        ok: true,
        value: {
          groups: [
            {
              id: 'deepseek',
              name: 'DeepSeek',
              models: [{ id: 'deepseek-chat', name: 'DeepSeek Chat' }],
            },
            {
              id: 'openai',
              name: 'OpenAI',
              models: [{ id: 'gpt-5', name: 'GPT-5' }],
            },
          ],
          failures: [],
        },
      },
    ]
    const form = {
      mutate: async (ops, revision) => { calls.push({ ops, revision }); return true },
    }
    const remote = {
      session: {
        modelCatalog: async () => responses[Math.min(catalogCallCount++, responses.length - 1)],
      },
      $on: (event, handler) => {
        if (!listeners.has(event)) listeners.set(event, new Set())
        listeners.get(event).add(handler)
        return () => { listeners.get(event)?.delete(handler) }
      },
    }
    const childScope = { remote, effect: effect => effect() }
    plugin.apply({
      locale: { register: () => () => {}, bind: () => key => key },
      configForms: { get: () => form },
      slots: {
        inject: (_name, register) => register(),
        register: (options, component) => { registration = { ...options, component }; return () => {} },
      },
      effect: effect => effect(),
      inject: (services, init) => {
        if (services.includes('remote.session')) init(childScope)
      },
    })

    const render = mountEditor(registration, { beginRender }, {
      ...acceptedValue,
      subagentRoute: 'openai/gpt-4.1',
    })
    let tree = render()
    let field = find(tree, node => node.props?.id === 'antigravity-subagentRoute')
    let rendered = field.type(field.props)
    flushEffects()
    await new Promise(resolve => setImmediate(resolve))

    tree = render()
    field = find(tree, node => node.props?.id === 'antigravity-subagentRoute')
    rendered = field.type(field.props)

    const select = find(rendered, node => node.type === 'select' && node.props?.id === 'antigravity-subagentRoute')
    assert(select, 'Should render a select dropdown when remote catalog is available')
    assert.equal(select.props.value, 'openai/gpt-4.1')

    // Antigravity/agy providers must be excluded; retained unavailable route stays selectable.
    assert.equal(find(select, node => node.type === 'optgroup' && node.props?.label === 'Antigravity'), undefined)
    assert.equal(find(select, node => node.type === 'optgroup' && node.props?.label === 'Custom AGY'), undefined)
    const retainedOption = find(select, node => node.type === 'option' && node.props?.value === 'openai/gpt-4.1')
    assert.equal(retainedOption.children[0], 'openai/gpt-4.1subagentRouteUnavailableSuffix')
    const dsOption = find(select, node => node.type === 'option' && node.props?.value === 'deepseek/deepseek-chat')
    assert.equal(dsOption.children[0], 'DeepSeek Chat (deepseek-chat)')
    const partialHint = find(rendered, node => node.type === 'p')
    assert.equal(partialHint.children[0], 'subagentRouteHint subagentRoutePartial')

    // Refresh via llm/adapters-updated brings in OpenAI.
    for (const handler of listeners.get('llm/adapters-updated') ?? []) handler()
    await new Promise(resolve => setImmediate(resolve))
    tree = render()
    field = find(tree, node => node.props?.id === 'antigravity-subagentRoute')
    rendered = field.type(field.props)
    const selectAfterRefresh = find(rendered, node => node.type === 'select')
    assert(find(selectAfterRefresh, node => node.type === 'option' && node.props?.value === 'openai/gpt-5'))

    // Select a model and save.
    selectAfterRefresh.props.onChange({ target: { value: 'deepseek/deepseek-chat' } })
    tree = render()
    tree.props.onSubmit({ preventDefault: () => {} })
    await new Promise(resolve => setImmediate(resolve))
    await new Promise(resolve => setImmediate(resolve))
    assert.equal(calls.length, 1)
    assert.deepEqual(JSON.parse(JSON.stringify(calls[0].ops)), [
      { op: 'set', path: ['subagentRoute'], value: 'deepseek/deepseek-chat' },
    ])

    // Toggle to manual input and clear to unset.
    tree = render({ revision: 8, value: { ...acceptedValue, subagentRoute: 'deepseek/deepseek-chat' } })
    field = find(tree, node => node.props?.id === 'antigravity-subagentRoute')
    rendered = field.type(field.props)
    const manualBtn = find(rendered, node => node.type === 'button' && node.children?.includes('subagentRouteManual'))
    assert(manualBtn)
    manualBtn.props.onClick()

    tree = render({ revision: 8, value: { ...acceptedValue, subagentRoute: 'deepseek/deepseek-chat' } })
    field = find(tree, node => node.props?.id === 'antigravity-subagentRoute')
    rendered = field.type(field.props)
    const manualInput = find(rendered, node => node.type === 'input' && node.props?.id === 'antigravity-subagentRoute')
    assert(manualInput)
    manualInput.props.onChange({ target: { value: '  ' } })
    tree = render({ revision: 8, value: { ...acceptedValue, subagentRoute: 'deepseek/deepseek-chat' } })
    tree.props.onSubmit({ preventDefault: () => {} })
    await new Promise(resolve => setImmediate(resolve))
    await new Promise(resolve => setImmediate(resolve))
    assert.equal(calls.length, 2)
    assert.deepEqual(JSON.parse(JSON.stringify(calls[1].ops)), [
      { op: 'unset', path: ['subagentRoute'] },
    ])

    // Switching back to dropdown in read-only mode disables the select element.
    const selectBtn = find(rendered, node => node.type === 'button' && node.children?.includes('subagentRouteSelect'))
    assert(selectBtn)
    selectBtn.props.onClick()
    tree = render({ writable: false })
    field = find(tree, node => node.props?.id === 'antigravity-subagentRoute')
    rendered = field.type(field.props)
    assert.equal(find(rendered, node => node.type === 'select').props.disabled, true)
  }

  // 3. Failed catalog load shows error hint and Retry button.
  {
    const { plugin, beginRender, flushEffects } = await loadClientWithEffects()
    let registration
    let attempts = 0
    const form = { mutate: async () => true }
    const remote = {
      session: {
        modelCatalog: async () => {
          attempts += 1
          return attempts === 1
            ? { ok: false, error: 'down' }
            : { ok: true, value: { groups: [{ id: 'openai', name: 'OpenAI', models: [{ id: 'gpt-5', name: 'GPT-5' }] }], failures: [] } }
        },
      },
    }
    plugin.apply({
      locale: { register: () => () => {}, bind: () => key => key },
      configForms: { get: () => form },
      slots: {
        inject: (_name, register) => register(),
        register: (options, component) => { registration = { ...options, component }; return () => {} },
      },
      effect: effect => effect(),
      inject: (services, init) => {
        if (services.includes('remote.session')) init({ remote, effect: effect => effect() })
      },
    })
    const render = mountEditor(registration, { beginRender })
    let tree = render()
    let field = find(tree, node => node.props?.id === 'antigravity-subagentRoute')
    field.type(field.props)
    flushEffects()
    await new Promise(resolve => setImmediate(resolve))

    tree = render()
    field = find(tree, node => node.props?.id === 'antigravity-subagentRoute')
    let rendered = field.type(field.props)
    assert.equal(find(rendered, node => node.type === 'p')?.children[0], 'subagentRouteLoadFailed')
    const retryBtn = find(rendered, node => node.type === 'button' && node.children?.includes('subagentRouteRetry'))
    assert(retryBtn)
    retryBtn.props.onClick()
    await new Promise(resolve => setImmediate(resolve))

    tree = render()
    field = find(tree, node => node.props?.id === 'antigravity-subagentRoute')
    rendered = field.type(field.props)
    assert(find(rendered, node => node.type === 'option' && node.props?.value === 'openai/gpt-5'))
  }
})

test('contextWindow is optional: clearing unsets it for auto-detection and invalid values block saving', async () => {
  const { plugin, beginRender } = await loadClient()
  let registration
  const calls = []
  const form = {
    mutate: async (ops, revision) => { calls.push({ ops, revision }); return true },
  }
  plugin.apply({
    locale: { register: () => () => {}, bind: () => key => key },
    configForms: { get: () => form, whileServed: (_namespaces, register) => register() },
    slots: {
      inject: (_name, register) => register(),
      register: (options, component) => { registration = { ...options, component }; return () => {} },
    },
    effect: effect => effect(),
  })
  const render = mountEditor(registration, { beginRender }, { ...acceptedValue, contextWindow: 250000 })
  let tree = render()
  let field = find(tree, node => node.props?.id === 'antigravity-contextWindow')
  assert.equal(field.props.value, '250000')
  assert.equal(field.props.placeholder, 'contextWindowPlaceholder')

  // Invalid numeric input disables saving.
  field.props.onChange('0')
  tree = render()
  field = find(tree, node => node.props?.id === 'antigravity-contextWindow')
  assert.equal(field.props.invalid, true)
  assert.equal(find(tree, node => node.props?.type === 'submit').props.disabled, true)

  // Clearing to empty is valid and unsets contextWindow.
  field.props.onChange('')
  tree = render()
  field = find(tree, node => node.props?.id === 'antigravity-contextWindow')
  assert.equal(field.props.invalid, undefined)
  assert.equal(find(tree, node => node.props?.type === 'submit').props.disabled, false)
  tree.props.onSubmit({ preventDefault: () => {} })
  await new Promise(resolve => setImmediate(resolve))
  await new Promise(resolve => setImmediate(resolve))
  assert.equal(calls.length, 1)
  assert.equal(calls[0].ops.length, 1)
  assert.equal(calls[0].ops[0].op, 'unset')
  assert.deepEqual([...calls[0].ops[0].path], ['contextWindow'])
})

test('composer usage pill uses antigravityNativeUsage for Antigravity sessions and falls back to tokenUsage otherwise', async () => {
  const { plugin, beginRender } = await loadClient()
  const registrations = []
  const chatForm = { getSnapshot: () => ({ value: { performanceUsage: 'detailed' } }) }
  const settingsForm = { mutate: async () => true }
  const dictionary = {
    usageTitle: 'Token usage',
    usageCacheHitPill: 'Cache hit {percent}%',
    usageCacheHit: 'Cache hit',
    usageInput: 'Uncached input',
    usageCacheRead: 'Cached input',
    usageCacheWrite: 'Cache write',
    usageOutput: 'Output',
    usageCount: '{count} tok',
  }
  const format = (key, params = {}) => (dictionary[key] ?? key).replace(/\{(\w+)\}/g, (_, name) => String(params[name] ?? ''))
  const slots = {
    inject: (_name, register) => register(),
    register: (options, component) => {
      registrations.push({ ...options, component })
      return () => {}
    },
  }
  plugin.apply({
    locale: { register: () => () => {}, bind: () => format },
    configForms: { get: id => id === 'chat' ? chatForm : settingsForm },
    slots,
    effect: effect => effect(),
  })
  const pill = registrations.find(entry => entry.name === 'conversation.composer.dock' && entry.id === 'usage')
  assert(pill, 'Expected conversation.composer.dock usage replacement')
  assert.equal(pill.order, 1)
  assert.equal(pill.priority, -1)
  assert.equal(pill.inject().hooks.chatSettings, chatForm)

  // Antigravity session: prefers antigravityNativeUsage over context-aligned tokenUsage.
  beginRender()
  const agyProjection = key => {
    if (key === 'antigravityNativeUsage') {
      return { uncachedInputTokens: 8737, outputTokens: 1033, cacheReadTokens: 27624, cacheWriteTokens: 0 }
    }
    if (key === 'tokenUsage') {
      return { uncachedInputTokens: 13577, outputTokens: 1033, cacheReadTokens: 0, cacheWriteTokens: 0 }
    }
    return undefined
  }
  let tree = pill.component({
    ...pill.inject(),
    useProjection: agyProjection,
    useChatSettings: selector => selector({ value: { performanceUsage: 'detailed' } }),
  })
  const button = find(tree, node => node.type === 'button')
  assert(button)
  assert.equal(button.props['aria-label'], '37.4K tok · Cache hit 76%')

  // Opening the dialog reveals exact uncached, cached, and output buckets.
  button.props.onClick()
  beginRender()
  tree = pill.component({
    ...pill.inject(),
    useProjection: agyProjection,
    useChatSettings: selector => selector({ value: { performanceUsage: 'detailed' } }),
  })
  const portal = tree.children.find(child => child && child.container?.nodeName === 'BODY')
  assert(portal, 'Expected usage details dialog portaled to document.body')
  const details = find(portal.node, node => node.type === 'dl')
  const rowTexts = details.children.map(child => child.children.join(''))
  assert.deepEqual(rowTexts, [
    'Cache hit', '76%',
    'Uncached input', '8,737 tok',
    'Cached input', '27,624 tok',
    'Output', '1,033 tok',
  ])

  // Compact mode renders only cache hit without dialog.
  beginRender()
  tree = pill.component({
    ...pill.inject(),
    useProjection: agyProjection,
    useChatSettings: selector => selector({ value: { performanceUsage: 'compact' } }),
  })
  assert.equal(find(tree, node => node.type === 'button'), undefined)
  assert(find(tree, node => node.props?.title === 'Cache hit 76%'))

  // Non-Antigravity session (antigravityNativeUsage === null): falls back to core tokenUsage.
  beginRender()
  const nativeProjection = key => {
    if (key === 'antigravityNativeUsage') return null
    if (key === 'tokenUsage') {
      return { uncachedInputTokens: 5, outputTokens: 100, cacheReadTokens: 9995, cacheWriteTokens: 0 }
    }
    return undefined
  }
  tree = pill.component({
    ...pill.inject(),
    useProjection: nativeProjection,
    useChatSettings: selector => selector({ value: { performanceUsage: 'detailed' } }),
  })
  const nativeButton = find(tree, node => node.type === 'button')
  assert(nativeButton)
  assert.equal(nativeButton.props['aria-label'], '10.1K tok · Cache hit 99.95%')
})

test('assistant turn usage action renders true Antigravity per-turn totals and stays silent on non-Antigravity messages', async () => {
  const { plugin, beginRender } = await loadClient()
  const registrations = []
  const chatForm = { getSnapshot: () => ({ value: { performanceUsage: 'detailed' } }) }
  const settingsForm = { mutate: async () => true }
  const dictionary = {
    usageCacheHit: 'Cache hit',
    usageInput: 'Uncached input',
    usageCacheRead: 'Cached input',
    usageCacheWrite: 'Cache write',
    usageOutput: 'Output',
    usageCount: '{count} tok',
    turnUsageTitle: 'Turn usage',
    turnUsageConsumed: 'Usage {total}',
    turnUsageModel: 'Provider / model',
    turnUsageReasoning: ' ({tokens} reasoning)',
  }
  const format = (key, params = {}) => (dictionary[key] ?? key).replace(/\{(\w+)\}/g, (_, name) => String(params[name] ?? ''))
  const slots = {
    inject: (_name, register) => register(),
    register: (options, component) => {
      registrations.push({ ...options, component })
      return () => {}
    },
  }
  plugin.apply({
    locale: { register: () => () => {}, bind: () => format },
    configForms: { get: id => id === 'chat' ? chatForm : settingsForm },
    slots,
    effect: effect => effect(),
  })
  const action = registrations.find(entry => entry.name === 'conversation.chat.assistant-actions' && entry.id === 'antigravity-turn-usage')
  assert(action, 'Expected conversation.chat.assistant-actions turn usage registration')
  assert.equal(action.order, 20)
  assert.equal(action.inject().hooks.chatSettings, chatForm)

  const turnMap = {
    'msg-agy-1': {
      uncachedInputTokens: 8737,
      outputTokens: 1033,
      totalTokens: 37394,
      cacheReadTokens: 27624,
      cacheWriteTokens: 0,
      reasoningTokens: 767,
      route: { provider: 'antigravity-native', model: 'gemini-4-neon' },
    },
  }
  const useProjection = (key, selector) => {
    const value = key === 'antigravityNativeTurnUsage' ? turnMap : null
    return typeof selector === 'function' ? selector(value) : value
  }

  // Antigravity message in detailed mode renders real per-turn usage and opens full dialog.
  beginRender()
  let tree = action.component({
    ...action.inject(),
    messageId: 'msg-agy-1',
    useProjection,
    useChatSettings: selector => selector({ value: { performanceUsage: 'detailed' } }),
  })
  const button = find(tree, node => node.type === 'button')
  assert(button)
  assert.equal(button.props['aria-label'], 'Usage 37.4K tok')

  button.props.onClick()
  beginRender()
  tree = action.component({
    ...action.inject(),
    messageId: 'msg-agy-1',
    useProjection,
    useChatSettings: selector => selector({ value: { performanceUsage: 'detailed' } }),
  })
  const portal = tree.children.find(child => child && child.container?.nodeName === 'BODY')
  assert(portal, 'Expected turn usage details dialog portaled to document.body')
  const details = find(portal.node, node => node.type === 'dl')
  const flattenText = node => typeof node === 'string' ? node : (node.children ?? []).map(flattenText).join('')
  assert.deepEqual(details.children.map(flattenText), [
    'Provider / model', 'antigravity-native/gemini-4-neon',
    'Cache hit', '76%',
    'Uncached input', '8,737 tok',
    'Cached input', '27,624 tok',
    'Cache write', '0 tok',
    'Output', '1,033 tok (767 tok reasoning)',
  ])

  // Compact mode hides the per-turn pill.
  beginRender()
  assert.equal(action.component({
    ...action.inject(),
    messageId: 'msg-agy-1',
    useProjection,
    useChatSettings: selector => selector({ value: { performanceUsage: 'compact' } }),
  }), null)

  // Non-Antigravity message (absent from turnMap) returns null.
  beginRender()
  assert.equal(action.component({
    ...action.inject(),
    messageId: 'msg-native',
    useProjection,
    useChatSettings: selector => selector({ value: { performanceUsage: 'detailed' } }),
  }), null)
})

test('composer quota pill and settings quota card share live 5h/7d quota and stay hidden on non-Antigravity sessions', async () => {
  const source = await readFile(new URL('../src/client/index.js', import.meta.url), 'utf8')
  const requestedUrls = []
  let callIndex = 0
  const quotaPayload = pct5h => ({
    ok: true,
    quota: {
      fetchedAt: Date.now(),
      groups: [
        {
          name: 'Gemini Models',
          description: 'Models within this group: Gemini 4 Neon',
          buckets: [
            { id: 'gemini-weekly', name: 'Weekly Limit Remaining', window: 'weekly', remainingFraction: 0.81, remainingPercent: 81, resetTime: new Date(Date.now() + 6 * 86400_000).toISOString() },
            { id: 'gemini-5h', name: 'Five Hour Limit Remaining', window: '5h', remainingFraction: pct5h / 100, remainingPercent: pct5h, resetTime: new Date(Date.now() + 4 * 3600_000).toISOString() },
          ],
        },
        {
          name: 'Claude and GPT models',
          description: 'Models within this group: Claude Opus 5.5',
          buckets: [
            { id: '3p-weekly', name: 'Weekly Limit Remaining', window: 'weekly', remainingFraction: 1, remainingPercent: 100, resetTime: null },
            { id: '3p-5h', name: 'Five Hour Limit Remaining', window: '5h', remainingFraction: 1, remainingPercent: 100, resetTime: null },
          ],
        },
      ],
    },
  })

  let definition
  vm.runInNewContext(source, {
    window: { __ModuleLoader__: { load: value => { definition = value } } },
    document: { body: { nodeName: 'BODY' }, baseURI: 'http://127.0.0.1:4321/' },
    __DSH_TRANSPORT__: {
      fetch: async url => {
        requestedUrls.push(String(url))
        callIndex += 1
        return {
          ok: true,
          status: 200,
          json: async () => quotaPayload(callIndex === 1 ? 94 : 91),
        }
      },
    },
    URL,
    Date,
  })

  const makeHooks = () => {
    const state = []
    const effects = []
    let index = 0
    return {
      React: {
        createElement: (type, props, ...children) => {
          const { key: _key, ...rest } = props ?? {}
          return {
            type,
            props: rest,
            children: children.flat(Infinity).filter(child => child !== null && child !== undefined && child !== false),
          }
        },
        useState: initial => {
          const slot = index++
          if (!(slot in state)) state[slot] = typeof initial === 'function' ? initial() : initial
          return [state[slot], value => { state[slot] = typeof value === 'function' ? value(state[slot]) : value }]
        },
        useRef: initial => {
          const slot = index++
          if (!(slot in state)) state[slot] = { current: initial }
          return state[slot]
        },
        useEffect: fn => { effects.push(fn) },
      },
      beginRender: () => { index = 0 },
      flushEffects: () => { while (effects.length) effects.shift()() },
    }
  }

  const hooks = makeHooks()
  const ReactDOM = { createPortal: (node, container) => ({ node, container }) }
  const entry = definition.factory(name => name === 'react-dom' ? ReactDOM : hooks.React)
  const registrations = []
  const dictionary = {
    quotaTitle: 'Antigravity quota',
    quotaCardTitle: 'Account quota remaining',
    quotaCardHint: 'Hint',
    quotaLoading: 'Loading…',
    quotaRefreshing: 'Refreshing…',
    quotaRefresh: 'Refresh',
    quotaActiveGroup: 'Active',
    quotaFiveHour: '5-hour remaining',
    quotaWeekly: '7-day remaining',
    quotaPillLabel: '5h/7d',
    quotaPillError: 'Quota !',
    quotaResetAt: 'Resets in {countdown} ({time})',
    quotaResetCountdown: 'Resets in {countdown}',
    quotaRefreshingSoon: 'Refreshing soon',
    quotaResetDaysHours: '{days}d {hours}h',
    quotaResetHoursMinutes: '{hours}h {minutes}m',
    quotaResetMinutes: '{minutes}m',
    quotaUpdatedAt: 'Updated {time}',
  }
  const format = (key, params = {}) => (dictionary[key] ?? key).replace(/\{(\w+)\}/g, (_, name) => String(params[name] ?? ''))
  entry.apply({
    locale: { register: () => () => {}, bind: () => format },
    configForms: { get: () => ({ mutate: async () => true }) },
    slots: {
      inject: (_name, register) => register(),
      register: (options, component) => { registrations.push({ ...options, component }); return () => {} },
    },
    effect: effect => effect(),
    inject: () => {},
  })

  const pill = registrations.find(item => item.name === 'conversation.composer.dock' && item.id === 'antigravity-quota')
  const settings = registrations.find(item => item.name === 'settings.section' && item.id === 'antigravity-native')
  assert(pill && settings)
  assert.equal(pill.order, 2)

  // Non-Antigravity session renders nothing.
  hooks.beginRender()
  assert.equal(pill.component({
    ...pill.inject(),
    useProjection: key => key === 'modelSelection' ? { next: { provider: 'deepseek', model: 'deepseek-chat' } } : null,
  }), null)

  // Antigravity session loads quota via __DSH_TRANSPORT__.fetch and displays Gemini 5h/7d percentages.
  const geminiProjection = key => key === 'modelSelection'
    ? { next: { provider: 'antigravity-native', model: 'gemini-4-neon' } }
    : null
  hooks.beginRender()
  pill.component({ ...pill.inject(), useProjection: geminiProjection })
  hooks.flushEffects()
  await new Promise(resolve => setImmediate(resolve))
  assert.equal(requestedUrls[0], 'http://127.0.0.1:4321/api/antigravity-native/quota')

  hooks.beginRender()
  let tree = pill.component({ ...pill.inject(), useProjection: geminiProjection })
  const pillBtn = find(tree, node => node.type === 'button')
  assert.equal(pillBtn.props['aria-label'], 'Antigravity quota: 5h 94% · 7d 81%')

  // Switching to a Claude/GPT Antigravity model shows that group's 5h/7d percentages.
  hooks.beginRender()
  tree = pill.component({
    ...pill.inject(),
    useProjection: key => key === 'modelSelection'
      ? { next: { provider: 'antigravity-native', model: 'claude-opus-5-5' } }
      : null,
  })
  assert.equal(find(tree, node => node.type === 'button').props['aria-label'], 'Antigravity quota: 5h 100% · 7d 100%')

  // Opening the dialog and clicking Refresh requests ?refresh=1 and updates the shared store.
  pillBtn.props.onClick()
  hooks.beginRender()
  tree = pill.component({ ...pill.inject(), useProjection: geminiProjection })
  const portal = tree.children.find(child => child && child.container?.nodeName === 'BODY')
  assert(portal, 'Expected quota dialog portaled to document.body')
  const refreshBtn = find(portal.node, node => node.type === 'button' && node.children?.includes('Refresh'))
  assert(refreshBtn)
  refreshBtn.props.onClick()
  await new Promise(resolve => setImmediate(resolve))
  assert.equal(requestedUrls[1], 'http://127.0.0.1:4321/api/antigravity-native/quota?refresh=1')

  // Settings page QuotaCard shares the refreshed 91% figure immediately.
  const settingsTree = settings.component({
    ...settings.inject(),
    useSettings: selector => selector({ status: 'ready', value: acceptedValue, writable: true, revision: 1 }),
  })
  const quotaCardNode = find(settingsTree, node => node.type?.name === 'QuotaCard')
  assert(quotaCardNode)
  const cardHooks = makeHooks()
  const cardEntry = definition.factory(name => name === 'react-dom' ? ReactDOM : cardHooks.React)
  assert(cardEntry)
  hooks.beginRender()
  const renderedCard = quotaCardNode.type(quotaCardNode.props)
  const flatten = node => typeof node === 'string' ? node : (node.children ?? []).map(flatten).join(' ')
  const cardText = flatten(renderedCard)
  assert.match(cardText, /Gemini Models/)
  assert.match(cardText, /91%/)
  assert.match(cardText, /81%/)
  assert.match(cardText, /Claude and GPT models/)
})
