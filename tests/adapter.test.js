import assert from 'node:assert/strict'
import { mkdtemp, readFile, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import test from 'node:test'
import { AntigravityNativeAdapter, PROVIDER } from '../src/host/adapter.js'
import { BindingStore } from '../src/host/binding-store.js'
import { resolveConfig } from '../src/host/config.js'
import {
  buildContextPressureUsage,
  estimateAssistantBlocksTokens,
  normalizeAcpUsage,
} from '../src/host/model-utils.js'
import { TestSubprocessRuntime } from './runtime.js'

const fakeServer = fileURLToPath(new URL('./fake-acp-server.js', import.meta.url))

class MemoryStore {
  constructor() {
    this.values = new Map()
    this.contextWindows = new Map()
  }
  get(id) { return this.values.get(id) }
  async put(id, value) { this.values.set(id, value) }
  getContextWindow(model) { return this.contextWindows.get(model) }
  async putContextWindow(model, contextWindow) { this.contextWindows.set(model, contextWindow) }
  async clearContextWindows() { this.contextWindows.clear() }
  async close() {}
}

async function fixture(overrides = {}, deploymentHost, attachments, approval) {
  const cwd = await mkdtemp(join(tmpdir(), 'dsh-antigravity-native-test-'))
  const promptLog = join(cwd, 'prompts.log')
  const promptJsonLog = join(cwd, 'prompts.jsonl')
  process.env.FAKE_AGY_PROMPT_LOG = promptLog
  process.env.FAKE_AGY_PROMPT_JSON_LOG = promptJsonLog
  const sessionId = 'native-session'
  const agent = { id: sessionId, session: { id: sessionId } }
  const runtime = new TestSubprocessRuntime(fakeServer)
  const ctx = {
    subprocess: runtime,
    agents: { get: id => id === sessionId ? agent : undefined },
    workingDirectory: { get: () => cwd },
    get: name => {
      if (name === 'webServer' && deploymentHost !== undefined) return { host: deploymentHost }
      if (name === 'attachments') return attachments
      if (name === 'approval') return approval
      return undefined
    },
  }
  const adapter = new AntigravityNativeAdapter(resolveConfig({
    binaryPath: process.execPath,
    discoveryWorkspace: cwd,
    stopGraceMs: 1000,
    ...overrides,
  }), ctx, new MemoryStore())
  return { cwd, promptLog, promptJsonLog, adapter, runtime, sessionId }
}

async function collect(adapter, options) {
  const chunks = []
  for await (const chunk of adapter.stream(options)) chunks.push(chunk)
  return chunks
}

function options(sessionId, messages, extra = {}) {
  return { provider: PROVIDER, model: 'model-a', reasoningEffort: 'low', sessionId, messages, ...extra }
}

test('registers native model metadata and streams append-only follow-ups', async () => {
  const { cwd, promptLog, adapter, sessionId } = await fixture()
  try {
    const models = await adapter.listModels(PROVIDER)
    assert.equal(models.length, 2)
    assert.equal(models[0].reasoning.efforts.length, 3)
    const resolved = await adapter.resolveModel(PROVIDER, 'model-a')
    assert.equal(resolved.context.contextWindow, 200000)
    const first = await collect(adapter, options(sessionId, [
      { role: 'user', content: [{ type: 'text', text: 'remember this token' }] },
    ]))
    assert(first.some(chunk => chunk.type === 'block-start' && chunk.blockType === 'text'))
    assert.equal(first.at(-1).type, 'finish')
    const second = await collect(adapter, options(sessionId, [
      { role: 'user', content: [{ type: 'text', text: 'remember this token' }] },
      { role: 'assistant', content: [{ type: 'text', text: 'first response' }] },
      { role: 'user', content: [{ type: 'text', text: 'second message' }] },
    ], { model: 'model-b' }))
    assert(second.some(chunk => chunk.type === 'text-delta' && chunk.text === 'second response'))
    await assert.rejects(() => collect(adapter, options(sessionId, [
      { role: 'user', content: [{ type: 'text', text: 'remember this token' }] },
      { role: 'assistant', content: [{ type: 'text', text: 'first response' }] },
      { role: 'user', content: [{ type: 'text', text: 'second message' }] },
    ])), error => error.code === 'ACP_DUPLICATE_PROMPT')
    const prompts = await readFile(promptLog, 'utf8')
    assert(!prompts.includes('remember this token\nsecond message'))
    assert(prompts.includes('second message'))
  } finally {
    await adapter.dispose()
    await rm(cwd, { recursive: true, force: true })
    delete process.env.FAKE_AGY_PROMPT_LOG
  }
})

test('post-turn context injections end the turn without prompting agy', async () => {
  const { cwd, promptLog, adapter, sessionId } = await fixture()
  const human = { id: 'human-1', role: 'user', content: [{ type: 'text', text: 'first message' }] }
  const runtimeContext = {
    id: 'ctx-1',
    role: 'user',
    content: [{ type: 'text', text: 'Current date: 2026-12-07' }],
    source: { kind: 'runtime-context' },
  }
  const reply = { id: 'reply-1', role: 'assistant', content: [{ type: 'text', text: 'first response' }] }
  const settled = {
    id: 'notice-1',
    role: 'user',
    content: [{ type: 'text', text: 'Background subagent gdrive-reader finished. Result: all files synced.' }],
    source: { kind: 'subagent-settled', form: 'notice', summary: 'Background subagent finished', senderSessionId: 'child-1' },
  }
  try {
    await collect(adapter, options(sessionId, [human]))
    // A history with pre-reply runtime-context and no post-turn injection is still a genuine retry.
    await assert.rejects(() => collect(adapter, options(sessionId, [human, runtimeContext, reply])),
      error => error.code === 'ACP_DUPLICATE_PROMPT')
    const chunks = await collect(adapter, options(sessionId, [human, runtimeContext, reply, settled]))
    assert.deepEqual(chunks.at(-1), { type: 'finish', reason: { kind: 'stop' } })
    const prompts = await readFile(promptLog, 'utf8')
    assert(!prompts.includes('gdrive-reader finished'), 'host context must not enter the agy conversation')
    assert(!prompts.includes('Current date:'), 'runtime-context must not enter the agy conversation')
    // A history with no trailing injection and no new human turn is a genuine retry.
    await assert.rejects(() => collect(adapter, options(sessionId, [human, reply])),
      error => error.code === 'ACP_DUPLICATE_PROMPT')
  } finally {
    await adapter.dispose()
    await rm(cwd, { recursive: true, force: true })
    delete process.env.FAKE_AGY_PROMPT_LOG
  }
})

test('a trailing context injection is never forwarded with the next human turn', async () => {
  const { cwd, promptLog, adapter, sessionId } = await fixture()
  try {
    const relayed = {
      id: 'relay-1',
      role: 'user',
      content: [{ type: 'text', text: 'Agent scout sent a message: files are ready.' }],
      source: { kind: 'agent-message', form: 'relay', senderSessionId: 'scout' },
    }
    const human = { id: 'human-2', role: 'user', content: [{ type: 'text', text: 'new request' }] }
    await collect(adapter, options(sessionId, [relayed, human]))
    const prompts = await readFile(promptLog, 'utf8')
    assert(prompts.includes('new request'))
    assert(!prompts.includes('Agent scout sent a message'), 'host context must stay on the DSH side')
  } finally {
    await adapter.dispose()
    await rm(cwd, { recursive: true, force: true })
    delete process.env.FAKE_AGY_PROMPT_LOG
  }
})

test('a rejected tool permission denies the action without cancelling the ACP prompt', async t => {
  const { cwd, adapter, sessionId } = await fixture({}, undefined, undefined, {
    request: async () => 'rejected',
  })
  t.after(async () => {
    await adapter.dispose()
    await rm(cwd, { recursive: true, force: true })
    delete process.env.FAKE_AGY_PROMPT_LOG
    delete process.env.FAKE_AGY_PROMPT_JSON_LOG
  })
  const chunks = await collect(adapter, options(sessionId, [
    { role: 'user', content: [{ type: 'text', text: 'request permission' }] },
  ]))
  assert(chunks.some(chunk => chunk.type === 'text-delta' && chunk.text === 'skipped denied action'))
  assert(chunks.some(chunk => chunk.type === 'block-end' && chunk.block.type === 'reasoning'
    && chunk.block.text === 'Considering the requested action.'))
  assert.deepEqual(chunks.at(-1), { type: 'finish', reason: { kind: 'stop' } })
})

test('a denial without a reply reports a permission error and keeps streamed thinking', async t => {
  const { cwd, adapter, sessionId } = await fixture({}, undefined, undefined, {
    request: async () => 'rejected',
  })
  t.after(async () => {
    await adapter.dispose()
    await rm(cwd, { recursive: true, force: true })
    delete process.env.FAKE_AGY_PROMPT_LOG
    delete process.env.FAKE_AGY_PROMPT_JSON_LOG
  })
  const chunks = await collect(adapter, options(sessionId, [
    { role: 'user', content: [{ type: 'text', text: 'request permission with no reply' }] },
  ]))
  assert(chunks.some(chunk => chunk.type === 'reasoning-delta'))
  assert.equal(chunks.at(-1).reason.kind, 'error')
  assert.equal(chunks.at(-1).reason.failure.code, 'ACP_PERMISSION_DENIED')
})

test('stopping a pending permission sends session/cancel and allows a new human turn', async t => {
  const asked = Promise.withResolvers()
  const { cwd, adapter, sessionId } = await fixture({}, undefined, undefined, {
    request: ({ signal }) => {
      asked.resolve()
      return new Promise(resolve => signal.addEventListener('abort', () => resolve('cancelled'), { once: true }))
    },
  })
  const log = join(cwd, 'methods.log')
  process.env.FAKE_AGY_LOG = log
  t.after(async () => {
    await adapter.dispose()
    await rm(cwd, { recursive: true, force: true })
    delete process.env.FAKE_AGY_LOG
    delete process.env.FAKE_AGY_PROMPT_LOG
    delete process.env.FAKE_AGY_PROMPT_JSON_LOG
  })
  const controller = new AbortController()
  const messages = [{ role: 'user', content: [{ type: 'text', text: 'request permission' }] }]
  const turn = assert.rejects(collect(adapter, options(sessionId, messages, { signal: controller.signal })), /cancelled|interrupted/i)
  await asked.promise
  controller.abort()
  await turn
  assert.equal((await readFile(log, 'utf8')).split('\n').filter(method => method === 'session/cancel').length, 1)
  const followup = await collect(adapter, options(sessionId, [...messages,
    { role: 'user', content: [{ type: 'text', text: 'second message' }] },
  ]))
  assert(followup.some(chunk => chunk.type === 'text-delta' && chunk.text === 'second response'))
  assert.match(await readFile(log, 'utf8'), /session\/resume/)
})

test('rejects compaction and diverged history without calling a model', async () => {
  const { cwd, adapter, sessionId } = await fixture()
  try {
    await assert.rejects(() => collect(adapter, options(sessionId, [], { purpose: 'compaction' })), error => error.code === 'ACP_UNSUPPORTED_PURPOSE')
    await assert.rejects(() => collect(adapter, options(sessionId, [
      { role: 'user', content: [{ type: 'text', text: 'old one' }] },
      { role: 'user', content: [{ type: 'text', text: 'old two' }] },
    ])), error => error.code === 'ACP_MODEL_FAMILY_LOCKED')
  } finally {
    await adapter.dispose()
    await rm(cwd, { recursive: true, force: true })
    delete process.env.FAKE_AGY_PROMPT_LOG
  }
})

test('disables Antigravity title requests before starting a Utility Session', async () => {
  const { cwd, adapter, runtime, sessionId } = await fixture({ generateTitle: false })
  try {
    await assert.rejects(() => collect(adapter, options(sessionId, [
      { role: 'user', content: [{ type: 'text', text: 'Generate a title' }] },
    ], { purpose: 'session-title' })), error => error.code === 'ACP_TITLE_DISABLED')
    assert.equal(runtime.spawnCalls, 0)
  } finally {
    await adapter.dispose()
    await rm(cwd, { recursive: true, force: true })
    delete process.env.FAKE_AGY_PROMPT_LOG
  }
})

test('runs the independent title Utility Session when explicitly enabled', async () => {
  const { cwd, promptLog, adapter, runtime, sessionId } = await fixture({ generateTitle: true })
  try {
    const chunks = await collect(adapter, options(sessionId, [
      { role: 'user', content: [{ type: 'text', text: 'Title source text' }] },
    ], { purpose: 'session-title' }))
    assert(chunks.some(chunk => chunk.type === 'text-delta'))
    assert.equal(runtime.spawnCalls, 1)
    assert((await readFile(promptLog, 'utf8')).includes('Title source text'))
  } finally {
    await adapter.dispose()
    await rm(cwd, { recursive: true, force: true })
    delete process.env.FAKE_AGY_PROMPT_LOG
  }
})

test('invalidates cached model discovery after a volatile configuration update', async () => {
  const { cwd, adapter, runtime } = await fixture()
  try {
    await adapter.listModels(PROVIDER)
    await adapter.listModels(PROVIDER)
    assert.equal(runtime.spawnCalls, 1)
    adapter.invalidateDiscovery()
    await adapter.listModels(PROVIDER)
    assert.equal(runtime.spawnCalls, 2)
  } finally {
    await adapter.dispose()
    await rm(cwd, { recursive: true, force: true })
    delete process.env.FAKE_AGY_PROMPT_LOG
  }
})

test('rejects a prepared call when its discovery generation becomes stale', async () => {
  const { cwd, adapter } = await fixture()
  try {
    let release
    const discovery = new Promise(resolve => { release = resolve })
    adapter.discover = () => discovery
    const preparing = adapter.prepareCall(PROVIDER, 'model-a')
    const rejection = assert.rejects(preparing, error => error.code === 'ACP_CONFIG_CHANGED')
    adapter.invalidateDiscovery()
    release({ models: [{ id: 'model-a', name: 'Model A', inputModalities: ['text'] }], reasoning: undefined })
    await rejection
  } finally {
    await adapter.dispose()
    await rm(cwd, { recursive: true, force: true })
    delete process.env.FAKE_AGY_PROMPT_LOG
  }
})

test('refuses dispatch from a prepared call after configuration changes', async () => {
  const { cwd, adapter, runtime, sessionId } = await fixture()
  try {
    const prepared = await adapter.prepareCall(PROVIDER, 'model-a')
    assert.equal(runtime.spawnCalls, 1)
    adapter.invalidateDiscovery()
    const stream = prepared.stream(options(sessionId, [
      { role: 'user', content: [{ type: 'text', text: 'must not cross generations' }] },
    ]))
    await assert.rejects(async () => { for await (const _chunk of stream) {} }, error => error.code === 'ACP_CONFIG_CHANGED')
    assert.equal(runtime.spawnCalls, 1)
    await adapter.prepareCall(PROVIDER, 'model-a')
    assert.equal(runtime.spawnCalls, 2)
  } finally {
    await adapter.dispose()
    await rm(cwd, { recursive: true, force: true })
    delete process.env.FAKE_AGY_PROMPT_LOG
  }
})

test('reports the real plugin identity during ACP initialization', async () => {
  const { cwd, adapter } = await fixture()
  const initializeLog = join(cwd, 'initialize.json')
  process.env.FAKE_AGY_INITIALIZE_LOG = initializeLog
  try {
    await adapter.listModels(PROVIDER)
    const params = JSON.parse(await readFile(initializeLog, 'utf8'))
    const manifest = JSON.parse(await readFile(new URL('../package.json', import.meta.url), 'utf8'))
    assert.deepEqual(params.clientInfo, { name: 'dsh-antigravity-native', version: manifest.version })
    assert(!JSON.stringify(params.clientInfo).toLowerCase().includes('zed'))
  } finally {
    await adapter.dispose()
    await rm(cwd, { recursive: true, force: true })
    delete process.env.FAKE_AGY_PROMPT_LOG
    delete process.env.FAKE_AGY_INITIALIZE_LOG
  }
})

test('blocks a non-localhost listener by default and allows explicit opt-in', async () => {
  const blocked = await fixture({}, '192.0.2.20')
  try {
    await assert.rejects(() => blocked.adapter.listModels(PROVIDER), error => error.code === 'ACP_NON_LOCALHOST_DISABLED')
    await assert.rejects(() => collect(blocked.adapter, options(blocked.sessionId, [
      { role: 'user', content: [{ type: 'text', text: 'must not start' }] },
    ])), error => error.code === 'ACP_NON_LOCALHOST_DISABLED')
    assert.equal(blocked.runtime.spawnCalls, 0)
  } finally {
    await blocked.adapter.dispose()
    await rm(blocked.cwd, { recursive: true, force: true })
    delete process.env.FAKE_AGY_PROMPT_LOG
  }
  const allowed = await fixture({ allowNonLocalhost: true }, '192.0.2.20')
  try {
    assert.equal((await allowed.adapter.listModels(PROVIDER)).length, 2)
    assert.equal(allowed.runtime.spawnCalls, 1)
  } finally {
    await allowed.adapter.dispose()
    await rm(allowed.cwd, { recursive: true, force: true })
    delete process.env.FAKE_AGY_PROMPT_LOG
    delete process.env.FAKE_AGY_PROMPT_JSON_LOG
  }
})

test('advertises image input modality only when agy and attachments are both available', async () => {
  const withoutStore = await fixture()
  try {
    const models = await withoutStore.adapter.listModels(PROVIDER)
    assert.deepEqual(models[0].inputModalities, ['text'])
    const resolved = await withoutStore.adapter.resolveModel(PROVIDER, 'model-a')
    assert.deepEqual(resolved.inputModalities, ['text'])
  } finally {
    await withoutStore.adapter.dispose()
    await rm(withoutStore.cwd, { recursive: true, force: true })
    delete process.env.FAKE_AGY_PROMPT_LOG
    delete process.env.FAKE_AGY_PROMPT_JSON_LOG
  }

  const fakeAttachments = { readImageRequest: async () => { throw new Error('unused') } }
  const withStore = await fixture({}, undefined, fakeAttachments)
  try {
    const models = await withStore.adapter.listModels(PROVIDER)
    assert.deepEqual(models[0].inputModalities, ['text', 'image'])
    const resolved = await withStore.adapter.resolveModel(PROVIDER, 'model-a')
    assert.deepEqual(resolved.inputModalities, ['text', 'image'])
  } finally {
    await withStore.adapter.dispose()
    await rm(withStore.cwd, { recursive: true, force: true })
    delete process.env.FAKE_AGY_PROMPT_LOG
    delete process.env.FAKE_AGY_PROMPT_JSON_LOG
  }

  process.env.FAKE_AGY_DISABLE_IMAGE = '1'
  const unsupportedAgy = await fixture({}, undefined, fakeAttachments)
  try {
    const models = await unsupportedAgy.adapter.listModels(PROVIDER)
    assert.deepEqual(models[0].inputModalities, ['text'])
    await assert.rejects(() => collect(unsupportedAgy.adapter, options(unsupportedAgy.sessionId, [
      {
        role: 'user',
        content: [{
          type: 'image',
          attachment: { attachmentId: 'sha256:11111111', mediaType: 'image/png', bytes: 4, width: 1, height: 1 },
        }],
      },
    ])), error => error.code === 'ACP_IMAGE_UNSUPPORTED')
  } finally {
    delete process.env.FAKE_AGY_DISABLE_IMAGE
    await unsupportedAgy.adapter.dispose()
    await rm(unsupportedAgy.cwd, { recursive: true, force: true })
    delete process.env.FAKE_AGY_PROMPT_LOG
    delete process.env.FAKE_AGY_PROMPT_JSON_LOG
  }
})

test('forwards ordered text and image blocks, supports image-only turns, and tolerates historical image offload', async () => {
  const pngBytes = new Uint8Array([0x89, 0x50, 0x4e, 0x47])
  const jpgBytes = new Uint8Array([0xff, 0xd8, 0xff, 0xe0])
  const reads = []
  const attachments = {
    async readImageRequest(ref, target) {
      reads.push({ id: ref.attachmentId, target })
      const data = ref.attachmentId === 'sha256:aaaaaaaa' ? pngBytes : jpgBytes
      return {
        variantId: `variant:${ref.attachmentId}`,
        attachment: ref,
        data,
        mediaType: ref.mediaType,
        bytes: data.byteLength,
        width: ref.width,
        height: ref.height,
      }
    },
  }
  const pngRef = { attachmentId: 'sha256:aaaaaaaa', mediaType: 'image/png', bytes: 4, width: 100, height: 80, name: 'shot.png' }
  const jpgRef = { attachmentId: 'sha256:bbbbbbbb', mediaType: 'image/jpeg', bytes: 4, width: 200, height: 120, name: 'photo.jpg' }
  const { cwd, promptJsonLog, adapter, sessionId } = await fixture({}, undefined, attachments)
  try {
    const first = await collect(adapter, options(sessionId, [
      { role: 'user', content: [{ type: 'image', attachment: pngRef }] },
    ]))
    const firstText = first.filter(chunk => chunk.type === 'text-delta').map(chunk => chunk.text).join('')
    assert.equal(firstText, `images:image/png:${Buffer.from(pngBytes).toString('base64')}`)
    assert.equal(reads.length, 1)
    assert.deepEqual(reads[0].target, { width: 100, height: 80, maxBytes: 4 })

    const second = await collect(adapter, options(sessionId, [
      { role: 'user', content: [{ type: 'image', attachment: pngRef, offloaded: true }] },
      { role: 'assistant', content: [{ type: 'text', text: firstText }] },
      {
        role: 'user',
        content: [
          { type: 'text', text: 'compare with this' },
          { type: 'image', attachment: jpgRef },
          { type: 'text', text: 'please explain' },
        ],
      },
    ]))
    const secondText = second.filter(chunk => chunk.type === 'text-delta').map(chunk => chunk.text).join('')
    assert.equal(secondText, `images:image/jpeg:${Buffer.from(jpgBytes).toString('base64')}|compare with this\nplease explain`)
    assert.equal(reads.length, 2)

    const sent = (await readFile(promptJsonLog, 'utf8')).trim().split('\n').map(line => JSON.parse(line))
    assert.deepEqual(sent[0], [{ type: 'image', mimeType: 'image/png', data: Buffer.from(pngBytes).toString('base64') }])
    assert.deepEqual(sent[1], [
      { type: 'text', text: 'compare with this' },
      { type: 'image', mimeType: 'image/jpeg', data: Buffer.from(jpgBytes).toString('base64') },
      { type: 'text', text: 'please explain' },
    ])
  } finally {
    await adapter.dispose()
    await rm(cwd, { recursive: true, force: true })
    delete process.env.FAKE_AGY_PROMPT_LOG
    delete process.env.FAKE_AGY_PROMPT_JSON_LOG
  }
})

test('rejects unreadable or oversized images without corrupting the session binding', async () => {
  let failRead = true
  const oversized = new Uint8Array(16 * 1024 * 1024)
  const tiny = new Uint8Array([1, 2, 3])
  const attachments = {
    async readImageRequest(ref) {
      if (failRead) throw new Error('ENOENT')
      const data = ref.attachmentId === 'sha256:hugehuge' ? oversized : tiny
      return {
        variantId: `variant:${ref.attachmentId}`,
        attachment: ref,
        data,
        mediaType: ref.mediaType,
        bytes: data.byteLength,
        width: ref.width,
        height: ref.height,
      }
    },
  }
  const smallRef = { attachmentId: 'sha256:smallimg', mediaType: 'image/png', bytes: 3, width: 10, height: 10 }
  const hugeRef = { attachmentId: 'sha256:hugehuge', mediaType: 'image/png', bytes: oversized.byteLength, width: 4000, height: 3000 }
  const { cwd, adapter, sessionId } = await fixture({}, undefined, attachments)
  try {
    await assert.rejects(() => collect(adapter, options(sessionId, [
      { role: 'user', content: [{ type: 'image', attachment: smallRef }] },
    ])), error => error.code === 'ACP_ATTACHMENT_READ_FAILED')

    failRead = false
    await assert.rejects(() => collect(adapter, options(sessionId, [
      { role: 'user', content: [{ type: 'image', attachment: hugeRef }] },
    ])), error => error.code === 'ACP_IMAGE_TOO_LARGE')

    const recovered = await collect(adapter, options(sessionId, [
      { role: 'user', content: [{ type: 'image', attachment: smallRef }] },
    ]))
    assert(recovered.some(chunk => chunk.type === 'text-delta' && chunk.text.includes('image/png:')))
  } finally {
    await adapter.dispose()
    await rm(cwd, { recursive: true, force: true })
    delete process.env.FAKE_AGY_PROMPT_LOG
    delete process.env.FAKE_AGY_PROMPT_JSON_LOG
  }
})

test('summarizes image attachments as text in title Utility Sessions without sending raw image bytes', async () => {
  const { cwd, promptJsonLog, adapter, sessionId } = await fixture({ generateTitle: true }, undefined, {
    readImageRequest: async () => { throw new Error('Utility requests must not read image bytes') },
  })
  try {
    const chunks = await collect(adapter, options(sessionId, [
      {
        role: 'user',
        content: [{
          type: 'image',
          attachment: { attachmentId: 'sha256:12345678', mediaType: 'image/png', bytes: 1024, width: 640, height: 480, name: 'diagram.png' },
        }],
      },
    ], { purpose: 'session-title' }))
    assert(chunks.some(chunk => chunk.type === 'text-delta'))
    const sent = JSON.parse((await readFile(promptJsonLog, 'utf8')).trim())
    assert.equal(sent.length, 1)
    assert.equal(sent[0].type, 'text')
    assert(sent[0].text.includes('[image: diagram.png (640x480, image/png)]'))
  } finally {
    await adapter.dispose()
    await rm(cwd, { recursive: true, force: true })
    delete process.env.FAKE_AGY_PROMPT_LOG
    delete process.env.FAKE_AGY_PROMPT_JSON_LOG
  }
})

test('streams ACP tool calls and plans into reasoning by default and respects showToolUpdates=false', async () => {
  const enabled = await fixture({ showToolUpdates: true })
  try {
    const chunks = await collect(enabled.adapter, options(enabled.sessionId, [
      { role: 'user', content: [{ type: 'text', text: 'run tools now' }] },
    ]))
    const reasoning = chunks.filter(chunk => chunk.type === 'reasoning-delta').map(chunk => chunk.text).join('')
    const text = chunks.filter(chunk => chunk.type === 'text-delta').map(chunk => chunk.text).join('')
    assert.equal(text, 'tools done')
    assert(reasoning.includes('Checking files first.\n\n▸ [execute · run_command] ls -la\n\n'))
    assert(reasoning.includes('✓ [execute · run_command] ls -la\n\n'))
    assert(reasoning.includes('Plan (1/1):\n- [x] Inspect workspace\n\n'))
  } finally {
    await enabled.adapter.dispose()
    await rm(enabled.cwd, { recursive: true, force: true })
    delete process.env.FAKE_AGY_PROMPT_LOG
    delete process.env.FAKE_AGY_PROMPT_JSON_LOG
  }

  const disabled = await fixture({ showToolUpdates: false })
  try {
    const chunks = await collect(disabled.adapter, options(disabled.sessionId, [
      { role: 'user', content: [{ type: 'text', text: 'run tools now' }] },
    ]))
    const reasoning = chunks.filter(chunk => chunk.type === 'reasoning-delta').map(chunk => chunk.text).join('')
    assert.equal(reasoning, 'Checking files first.')
  } finally {
    await disabled.adapter.dispose()
    await rm(disabled.cwd, { recursive: true, force: true })
    delete process.env.FAKE_AGY_PROMPT_LOG
    delete process.env.FAKE_AGY_PROMPT_JSON_LOG
  }
})

test('evicts idle sessions by TTL and LRU cap while resuming seamlessly', async t => {
  const cwd = await mkdtemp(join(tmpdir(), 'dsh-antigravity-native-pool-'))
  const log = join(cwd, 'methods.log')
  process.env.FAKE_AGY_LOG = log
  const runtime = new TestSubprocessRuntime(fakeServer)
  const agents = new Map(['s1', 's2', 's3'].map(id => [id, { id, session: { id } }]))
  const ctx = {
    subprocess: runtime,
    agents: { get: id => agents.get(id) },
    workingDirectory: { get: () => cwd },
    get: () => undefined,
  }
  const adapter = new AntigravityNativeAdapter(
    resolveConfig({ binaryPath: process.execPath, discoveryWorkspace: cwd, stopGraceMs: 200 }),
    ctx,
    new MemoryStore(),
    { sessionIdleTtlMs: 50, maxCachedSessions: 2 },
  )
  t.after(async () => {
    await adapter.dispose()
    await rm(cwd, { recursive: true, force: true })
    delete process.env.FAKE_AGY_LOG
  })

  await collect(adapter, options('s1', [{ role: 'user', content: [{ type: 'text', text: 'turn 1' }] }]))
  assert.equal(runtime.spawnCalls, 1)
  assert.equal(adapter.sessions.size, 1)

  // Idle TTL closes the process; next prompt resumes via BindingStore.
  await new Promise(resolve => setTimeout(resolve, 90))
  await Promise.allSettled(adapter.retiring)
  assert.equal(adapter.sessions.size, 0)

  await collect(adapter, options('s1', [
    { role: 'user', content: [{ type: 'text', text: 'turn 1' }] },
    { role: 'assistant', content: [{ type: 'text', text: 'first response' }] },
    { role: 'user', content: [{ type: 'text', text: 'turn 2' }] },
  ]))
  assert.equal(runtime.spawnCalls, 2)
  assert.match(await readFile(log, 'utf8'), /session\/resume/)

  // Use s2, touch s1 (making s2 the LRU), then open s3 -> s2 must be evicted cleanly.
  const longAdapter = new AntigravityNativeAdapter(
    resolveConfig({ binaryPath: process.execPath, discoveryWorkspace: cwd, stopGraceMs: 200 }),
    ctx,
    new MemoryStore(),
    { sessionIdleTtlMs: 60_000, maxCachedSessions: 2 },
  )
  t.after(() => longAdapter.dispose())

  await collect(longAdapter, options('s1', [{ role: 'user', content: [{ type: 'text', text: 's1-1' }] }]))
  await collect(longAdapter, options('s2', [{ role: 'user', content: [{ type: 'text', text: 's2-1' }] }]))
  await collect(longAdapter, options('s1', [
    { role: 'user', content: [{ type: 'text', text: 's1-1' }] },
    { role: 'assistant', content: [{ type: 'text', text: 'ok' }] },
    { role: 'user', content: [{ type: 'text', text: 's1-2' }] },
  ]))
  await collect(longAdapter, options('s3', [{ role: 'user', content: [{ type: 'text', text: 's3-1' }] }]))
  assert.equal(longAdapter.sessions.size, 2)
  assert.equal(longAdapter.sessions.has('s1'), true)
  assert.equal(longAdapter.sessions.has('s2'), false)
  assert.equal(longAdapter.sessions.has('s3'), true)
})

test('discover reuses live sessions and syncConfig invalidates selectively', async t => {
  const cwd = await mkdtemp(join(tmpdir(), 'dsh-antigravity-native-sync-'))
  const altCwd = await mkdtemp(join(tmpdir(), 'dsh-antigravity-native-sync-alt-'))
  const runtime = new TestSubprocessRuntime(fakeServer)
  const sessionId = 'sync-session'
  const agent = { id: sessionId, session: { id: sessionId } }
  const ctx = {
    subprocess: runtime,
    agents: { get: id => id === sessionId ? agent : undefined },
    workingDirectory: { get: () => cwd },
    get: () => undefined,
  }
  const state = {
    generateTitle: false,
    showToolUpdates: true,
    binaryPath: process.execPath,
    discoveryWorkspace: cwd,
    sandbox: true,
    autoApproveTools: false,
    allowNonLocalhost: false,
    subagentRoute: undefined,
    requestTimeoutMs: 30000,
    stopGraceMs: 200,
    contextWindow: 110000,
    maxPromptBytes: 180000,
  }
  const refs = Object.fromEntries(Object.keys(state).map(key => [key, { get: () => state[key] }]))
  const adapter = new AntigravityNativeAdapter(resolveConfig(refs), ctx, new MemoryStore())
  t.after(async () => {
    await adapter.dispose()
    await rm(cwd, { recursive: true, force: true })
    await rm(altCwd, { recursive: true, force: true })
  })

  // Direct stream creates 1 process; subsequent listModels reuses that live session without spawning.
  const first = await collect(adapter, options(sessionId, [
    { role: 'user', content: [{ type: 'text', text: 'run tools now' }] },
  ]))
  assert(first.filter(chunk => chunk.type === 'reasoning-delta').map(chunk => chunk.text).join('').includes('▸ [execute'))
  assert.equal(runtime.spawnCalls, 1)
  const models = await adapter.listModels(PROVIDER)
  assert.equal(models.length, 2)
  assert.equal(runtime.spawnCalls, 1)

  // Unchanged syncConfig is a no-op.
  assert.deepEqual(adapter.syncConfig(), { changed: false, replaceModels: false })

  // Toggling showToolUpdates keeps session & catalog alive and applies immediately on next prompt.
  state.showToolUpdates = false
  assert.deepEqual(adapter.syncConfig(), { changed: true, replaceModels: false })
  assert.equal(adapter.sessions.size, 1)
  const second = await collect(adapter, options(sessionId, [
    { role: 'user', content: [{ type: 'text', text: 'run tools now' }] },
    { role: 'assistant', content: [{ type: 'text', text: 'tools done' }] },
    { role: 'user', content: [{ type: 'text', text: 'run tools now' }] },
  ]))
  assert.equal(runtime.spawnCalls, 1)
  assert.equal(second.filter(chunk => chunk.type === 'reasoning-delta').map(chunk => chunk.text).join(''), 'Checking files first.')

  // Updating contextWindow refreshes model metadata without respawning discovery or active sessions.
  state.contextWindow = 250000
  assert.deepEqual(adapter.syncConfig(), { changed: true, replaceModels: true })
  assert.equal((await adapter.resolveModel(PROVIDER, 'model-a')).context.contextWindow, 250000)
  assert.equal(runtime.spawnCalls, 1)
  assert.equal(adapter.sessions.size, 1)

  // Updating discoveryWorkspace clears catalog for fresh probe while keeping active sessions alive.
  state.discoveryWorkspace = altCwd
  assert.deepEqual(adapter.syncConfig(), { changed: true, replaceModels: true })
  assert.equal(adapter.sessions.size, 1)
  await adapter.listModels(PROVIDER)
  assert.equal(runtime.spawnCalls, 2)

  // Updating subagentRoute closes active sessions so bridge can rebuild, without invalidating catalog.
  state.subagentRoute = 'deepseek/deepseek-chat'
  assert.deepEqual(adapter.syncConfig(), { changed: true, replaceModels: false })
  assert.equal(adapter.sessions.size, 0)
  await adapter.listModels(PROVIDER)
  assert.equal(runtime.spawnCalls, 2)
})

test('forwards agy autonomy flags and restarts sessions when auto-approval changes', async () => {
  const { cwd, adapter, runtime, sessionId } = await fixture()
  try {
    await adapter.listModels(PROVIDER)
    assert.deepEqual(runtime.spawnArgvs[0].slice(1), ['acp', '--sandbox'])
    assert(adapter.sessions.size === 0, 'discovery closes its probe process')

    // A live chat session keeps the argv it was started with.
    await collect(adapter, options(sessionId, [
      { role: 'user', content: [{ type: 'text', text: 'first turn' }] },
    ]))
    assert.equal(adapter.sessions.size, 1)
    const spawned = runtime.spawnCalls

    // Turning auto-approval on changes the argv, so live processes must be retired.
    adapter.config = resolveConfig({
      binaryPath: process.execPath,
      discoveryWorkspace: cwd,
      stopGraceMs: 1000,
      autoApproveTools: true,
    })
    assert.deepEqual(adapter.syncConfig(), { changed: true, replaceModels: true })
    assert.equal(adapter.sessions.size, 0)
    assert.equal(runtime.spawnCalls, spawned)

    await adapter.listModels(PROVIDER)
    assert.deepEqual(runtime.spawnArgvs.at(-1).slice(1), ['acp', '--sandbox', '--dangerously-skip-permissions'])
  } finally {
    await adapter.dispose()
    await rm(cwd, { recursive: true, force: true })
    delete process.env.FAKE_AGY_PROMPT_LOG
    delete process.env.FAKE_AGY_PROMPT_JSON_LOG
  }
})

test('normalizes ACP billed usage verbatim and builds context-pressure chunks separately', () => {
  assert.deepEqual(normalizeAcpUsage({
    inputTokens: 2176,
    outputTokens: 23,
    cachedReadTokens: 8541,
    cachedWriteTokens: 0,
    thoughtTokens: 20,
    totalTokens: 10740,
  }), {
    inputTokens: 2176,
    outputTokens: 23,
    cacheReadTokens: 8541,
    cacheWriteTokens: 0,
    reasoningTokens: 20,
    totalTokens: 10740,
  })
  assert.deepEqual(normalizeAcpUsage({
    inputTokens: 400,
    outputTokens: 100,
    cachedReadTokens: null,
    cachedWriteTokens: undefined,
    thoughtTokens: -5,
    totalTokens: 1.5,
  }), {
    inputTokens: 400,
    outputTokens: 100,
  })
  assert.deepEqual(normalizeAcpUsage({
    inputTokens: 8737,
    outputTokens: 1033,
    cachedReadTokens: 27624,
    cachedWriteTokens: 0,
    thoughtTokens: 767,
    totalTokens: 37394,
  }), {
    inputTokens: 8737,
    outputTokens: 1033,
    cacheReadTokens: 27624,
    cacheWriteTokens: 0,
    reasoningTokens: 767,
    totalTokens: 37394,
  })
  // thoughtTokens larger than outputTokens is dropped rather than poisoning validation.
  assert.deepEqual(normalizeAcpUsage({
    inputTokens: 10,
    outputTokens: 5,
    thoughtTokens: 9,
  }), {
    inputTokens: 10,
    outputTokens: 5,
  })
  assert.equal(normalizeAcpUsage(null), undefined)
  assert.equal(normalizeAcpUsage({ inputTokens: -0, outputTokens: 1 }), undefined)
  assert.equal(normalizeAcpUsage({ inputTokens: '10', outputTokens: 1 }), undefined)

  const replyTokens = estimateAssistantBlocksTokens([{ type: 'text', text: 'usage multistep response' }])
  assert.equal(replyTokens, 14)
  assert.deepEqual(buildContextPressureUsage(13591, replyTokens, 1033), {
    inputTokens: 13577,
    outputTokens: 1033,
  })
  assert.deepEqual(buildContextPressureUsage(10, 50, 3), {
    inputTokens: 0,
    outputTokens: 3,
  })
  assert.equal(buildContextPressureUsage(undefined, 10, 5), undefined)
})

test('forwards billed and context-pressure usage chunks, updates turn-1 request/context window, and omits usage on error finishes', async t => {
  const cwd = await mkdtemp(join(tmpdir(), 'dsh-antigravity-native-usage-'))
  const sessionId = 'usage-session'
  const deniedSessionId = 'usage-denied-session'
  const appendedContexts = []
  let currentRequestContext = { provider: PROVIDER, model: 'model-a', contextWindow: 200000 }
  const agent = {
    id: sessionId,
    session: {
      id: sessionId,
      requestContext: () => currentRequestContext,
      append: (type, data) => {
        if (type === 'request/context') {
          currentRequestContext = data
          appendedContexts.push(data)
        }
      },
    },
  }
  const deniedAgent = { id: deniedSessionId, session: { id: deniedSessionId } }
  const runtime = new TestSubprocessRuntime(fakeServer)
  let modelUpdates = 0
  const state = {
    generateTitle: false,
    showToolUpdates: true,
    binaryPath: process.execPath,
    discoveryWorkspace: cwd,
    sandbox: true,
    autoApproveTools: false,
    allowNonLocalhost: false,
    subagentRoute: undefined,
    requestTimeoutMs: 30000,
    stopGraceMs: 1000,
    contextWindow: undefined,
    maxPromptBytes: 180000,
  }
  const refs = Object.fromEntries(Object.keys(state).map(key => [key, { get: () => state[key] }]))
  const store = new MemoryStore()
  const ctx = {
    subprocess: runtime,
    agents: {
      get: id => id === sessionId ? agent : id === deniedSessionId ? deniedAgent : undefined,
    },
    workingDirectory: { get: () => cwd },
    get: name => name === 'approval' ? { request: async () => 'rejected' } : undefined,
  }
  const adapter = new AntigravityNativeAdapter(resolveConfig(refs), ctx, store, {
    onModelsUpdated: () => { modelUpdates += 1 },
  })
  const restartedAdapter = new AntigravityNativeAdapter(resolveConfig(refs), ctx, store)
  t.after(async () => {
    await adapter.dispose()
    await restartedAdapter.dispose()
    await rm(cwd, { recursive: true, force: true })
  })

  assert.equal((await adapter.resolveModel(PROVIDER, 'model-a')).context.contextWindow, 200000)

  const fullChunks = await collect(adapter, options(sessionId, [
    { role: 'user', content: [{ type: 'text', text: 'usage-full turn' }] },
  ]))
  const fullUsages = fullChunks.filter(chunk => chunk.type === 'usage').map(chunk => chunk.usage)
  assert.deepEqual(fullUsages, [
    {
      inputTokens: 2176,
      outputTokens: 23,
      cacheReadTokens: 8541,
      cacheWriteTokens: 0,
      reasoningTokens: 20,
      totalTokens: 10740,
    },
    {
      inputTokens: 10727,
      outputTokens: 23,
    },
  ])
  assert.equal(fullChunks.at(-1).type, 'finish')
  assert.equal(fullChunks.at(-1).reason.kind, 'stop')
  assert.equal(modelUpdates, 1)
  assert.deepEqual(appendedContexts, [{ provider: PROVIDER, model: 'model-a', contextWindow: 1048576 }])
  assert.equal(store.getContextWindow('model-a'), 1048576)
  assert.equal((await adapter.resolveModel(PROVIDER, 'model-a')).context.contextWindow, 1048576)
  assert.equal((await adapter.resolveModel(PROVIDER, 'model-b')).context.contextWindow, 200000)
  // A fresh adapter reading the same persisted store restores the model window immediately.
  assert.equal((await restartedAdapter.resolveModel(PROVIDER, 'model-a')).context.contextWindow, 1048576)

  currentRequestContext = { provider: PROVIDER, model: 'model-b', contextWindow: 200000 }
  const nullableChunks = await collect(adapter, options(sessionId, [
    { role: 'user', content: [{ type: 'text', text: 'usage-full turn' }] },
    { role: 'assistant', content: [{ type: 'text', text: 'usage full response' }] },
    { role: 'user', content: [{ type: 'text', text: 'usage-nullable turn' }] },
  ], { model: 'model-b' }))
  assert.deepEqual(nullableChunks.filter(chunk => chunk.type === 'usage').map(chunk => chunk.usage), [
    { inputTokens: 400, outputTokens: 100 },
    { inputTokens: 486, outputTokens: 100 },
  ])
  assert.equal(modelUpdates, 2)
  assert.equal(currentRequestContext.contextWindow, 524288)
  assert.equal((await adapter.resolveModel(PROVIDER, 'model-b')).context.contextWindow, 524288)

  const invalidChunks = await collect(adapter, options(sessionId, [
    { role: 'user', content: [{ type: 'text', text: 'usage-full turn' }] },
    { role: 'assistant', content: [{ type: 'text', text: 'usage full response' }] },
    { role: 'user', content: [{ type: 'text', text: 'usage-nullable turn' }] },
    { role: 'assistant', content: [{ type: 'text', text: 'usage nullable response' }] },
    { role: 'user', content: [{ type: 'text', text: 'usage-invalid turn' }] },
  ], { model: 'model-b' }))
  assert.equal(invalidChunks.some(chunk => chunk.type === 'usage'), false)
  assert.equal(invalidChunks.at(-1).reason.kind, 'stop')

  // An explicit user contextWindow override takes precedence over auto-detected sizes.
  state.contextWindow = 300000
  assert.equal((await adapter.resolveModel(PROVIDER, 'model-a')).context.contextWindow, 300000)
  // Clearing contextWindow back to undefined resumes auto-detected persisted sizes.
  state.contextWindow = undefined
  assert.equal((await adapter.resolveModel(PROVIDER, 'model-a')).context.contextWindow, 1048576)

  // Changing a spawn-affecting option clears persisted discovered windows so a new agy binary re-probes cleanly.
  state.sandbox = false
  assert.deepEqual(adapter.syncConfig(), { changed: true, replaceModels: true })
  assert.equal(store.getContextWindow('model-a'), undefined)
  assert.equal((await restartedAdapter.resolveModel(PROVIDER, 'model-a')).context.contextWindow, 200000)

  // A permission-denied turn converted into an error finish must not report usage.
  const deniedChunks = await collect(adapter, options(deniedSessionId, [
    { role: 'user', content: [{ type: 'text', text: 'permission no reply with usage' }] },
  ]))
  assert.equal(deniedChunks.some(chunk => chunk.type === 'usage'), false)
  assert.equal(deniedChunks.at(-1).reason.failure.code, 'ACP_PERMISSION_DENIED')
})

test('BindingStore persists session bindings and model context windows in separate domains', async () => {
  const opened = []
  const closed = []
  const makeDomain = name => {
    const tables = new Map()
    return {
      table: tableName => {
        if (!tables.has(tableName)) tables.set(tableName, new Map())
        const records = tables.get(tableName)
        return {
          get: key => records.get(key),
          put: async (key, value) => { records.set(key, value) },
          keys: () => records.keys(),
          deleteMany: async keys => {
            let count = 0
            for (const key of keys) if (records.delete(key)) count += 1
            return count
          },
        }
      },
      close: async () => { closed.push(name) },
    }
  }
  const store = await BindingStore.open({
    storageDomain: {
      open: async spec => {
        opened.push({ name: spec.name, version: spec.version })
        return makeDomain(spec.name)
      },
    },
  })
  assert.deepEqual(opened, [
    { name: 'antigravity_native', version: 1 },
    { name: 'antigravity_native_models', version: 1 },
  ])
  await store.put('session-1', {
    agySessionId: 'agy-1',
    cwd: '/tmp',
    forwardedUserCount: 1,
    lastUserSignature: 'sig',
  })
  assert.equal(store.get('session-1').agySessionId, 'agy-1')
  assert.equal(store.getContextWindow('model-a'), undefined)
  await store.putContextWindow('model-a', 1048576)
  assert.equal(store.getContextWindow('model-a'), 1048576)
  await store.clearContextWindows()
  assert.equal(store.getContextWindow('model-a'), undefined)
  await store.close()
  assert.deepEqual(closed, ['antigravity_native', 'antigravity_native_models'])
})

test('aligns multi-step tool usage to usage_update.used and runs manual /compact via agy without altering DSH history', async t => {
  const { cwd, promptLog, adapter, sessionId } = await fixture()
  let maintenanceCalls = 0
  let busy = false
  const agent = {
    id: sessionId,
    session: { id: sessionId },
    model: { current: () => ({ provider: PROVIDER, model: 'model-a', reasoningEffort: 'low' }) },
    runMaintenance: async fn => {
      if (busy) throw new Error(`agent "${sessionId}" already has active work`)
      maintenanceCalls += 1
      return fn(new AbortController().signal)
    },
  }
  adapter.ctx.agents = { get: id => id === sessionId ? agent : undefined }
  t.after(async () => {
    await adapter.dispose()
    await rm(cwd, { recursive: true, force: true })
    delete process.env.FAKE_AGY_PROMPT_LOG
    delete process.env.FAKE_AGY_PROMPT_JSON_LOG
  })

  // Unbound new session reports nothing to compact yet.
  assert.deepEqual(await adapter.compactSession(agent, '', new AbortController().signal), {
    kind: 'success',
    text: 'No Antigravity conversation history to compact yet.',
  })
  // Extra arguments are rejected.
  assert.deepEqual(await adapter.compactSession(agent, 'extra', new AbortController().signal), {
    kind: 'error',
    text: 'Usage: /compact (no arguments)',
  })

  // Turn 1: multi-step tool turn emits exact billed totals first and exact context-pressure sample second.
  const first = await collect(adapter, options(sessionId, [
    { role: 'user', content: [{ type: 'text', text: 'usage-multistep work' }] },
  ]))
  assert.deepEqual(first.filter(chunk => chunk.type === 'usage').map(chunk => chunk.usage), [
    {
      inputTokens: 8737,
      outputTokens: 1033,
      cacheReadTokens: 27624,
      cacheWriteTokens: 0,
      reasoningTokens: 767,
      totalTokens: 37394,
    },
    {
      inputTokens: 13577,
      outputTokens: 1033,
    },
  ])

  // Busy agent is rejected cleanly.
  busy = true
  assert.deepEqual(await adapter.compactSession(agent, '', new AbortController().signal), {
    kind: 'error',
    text: 'Antigravity compaction is unavailable while a turn is running.',
  })
  busy = false

  // Idle bound session forwards /compact directly to agy without changing DSH binding count.
  const compacted = await adapter.compactSession(agent, '', new AbortController().signal)
  assert.equal(maintenanceCalls, 1)
  assert.deepEqual(compacted, {
    kind: 'success',
    text: 'Compacted Antigravity context (13.6k → 15.2k / 1.0M).',
  })
  assert.equal(adapter.store.get(sessionId).forwardedUserCount, 1)

  // Follow-up turn continues smoothly without ACP_HISTORY_DIVERGED or ACP_DUPLICATE_PROMPT.
  const second = await collect(adapter, options(sessionId, [
    { role: 'user', content: [{ type: 'text', text: 'usage-multistep work' }] },
    { role: 'assistant', content: [{ type: 'text', text: 'usage multistep response' }] },
    { role: 'user', content: [{ type: 'text', text: 'second message' }] },
  ]))
  assert(second.some(chunk => chunk.type === 'text-delta' && chunk.text === 'second response'))
  const prompts = await readFile(promptLog, 'utf8')
  assert(prompts.includes('/compact\n---'))
})
