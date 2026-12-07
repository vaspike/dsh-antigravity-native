import assert from 'node:assert/strict'
import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import test from 'node:test'
import { Context } from '@deepseek-ai/cordis'
import { LlmRuntime } from '@deepseek-ai/dsh-llm'
import { LocalSubprocessRuntime } from '@deepseek-ai/dsh-subprocess-local'
import { AntigravityNativeAdapter, PROVIDER } from '../src/host/adapter.js'
import { resolveConfig } from '../src/host/config.js'
import { TestSubprocessRuntime } from './runtime.js'

const fakeServer = fileURLToPath(new URL('./fake-acp-server.js', import.meta.url))

class MemoryStore {
  constructor() { this.values = new Map() }
  get(id) { return this.values.get(id) }
  async put(id, value) { this.values.set(id, value) }
  async close() {}
}

test('works through the native LlmRuntime model and stream contracts', async () => {
  const cwd = await mkdtemp(join(tmpdir(), 'dsh-antigravity-native-runtime-'))
  const ctx = new Context()
  const sessionId = 'runtime-session'
  const agent = { id: sessionId, session: { id: sessionId } }
  try {
    await ctx.plugin(LlmRuntime)
    await ctx.plugin(LocalSubprocessRuntime)
    const adapter = new AntigravityNativeAdapter(resolveConfig({
      binaryPath: process.execPath,
      discoveryWorkspace: cwd,
      stopGraceMs: 1000,
    }), {
      subprocess: new TestSubprocessRuntime(fakeServer),
      agents: { get: () => agent },
      workingDirectory: { get: () => cwd },
      get: () => undefined,
    }, new MemoryStore())
    ctx.llm.registerAdapter([PROVIDER], adapter)
    ctx.effect(() => () => adapter.dispose())
    const models = await ctx.llm.listModels(PROVIDER)
    assert.equal(models.length, 2)
    const chunks = []
    for await (const chunk of ctx.llm.stream({
      provider: PROVIDER,
      model: 'model-a',
      reasoningEffort: 'low',
      sessionId,
      messages: [{ role: 'user', content: [{ type: 'text', text: 'usage-full remember this token' }] }],
    })) chunks.push(chunk)
    assert(chunks.some(chunk => chunk.type === 'block-end' && chunk.block.type === 'text'))
    assert.deepEqual(chunks.filter(chunk => chunk.type === 'usage').map(chunk => chunk.usage), [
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
    assert.equal(chunks.at(-1).type, 'finish')
    assert.equal(chunks.at(-1).reason.kind, 'stop')
    assert.equal((await ctx.llm.resolveModelInfo(PROVIDER, 'model-a')).context.contextWindow, 1048576)
  } finally {
    await ctx.fiber.dispose()
    await rm(cwd, { recursive: true, force: true })
  }
})

test('streams image attachments natively through LlmRuntime when AttachmentStore is mounted', async () => {
  const cwd = await mkdtemp(join(tmpdir(), 'dsh-antigravity-native-runtime-img-'))
  const ctx = new Context()
  const sessionId = 'runtime-image-session'
  const agent = { id: sessionId, session: { id: sessionId } }
  const pngBytes = new Uint8Array([0x89, 0x50, 0x4e, 0x47])
  const attachments = {
    async readImageRequest(ref) {
      return {
        variantId: `variant:${ref.attachmentId}`,
        attachment: ref,
        data: pngBytes,
        mediaType: ref.mediaType,
        bytes: pngBytes.byteLength,
        width: ref.width,
        height: ref.height,
      }
    },
  }
  try {
    await ctx.plugin(LlmRuntime)
    await ctx.plugin(LocalSubprocessRuntime)
    const adapter = new AntigravityNativeAdapter(resolveConfig({
      binaryPath: process.execPath,
      discoveryWorkspace: cwd,
      stopGraceMs: 1000,
    }), {
      subprocess: new TestSubprocessRuntime(fakeServer),
      agents: { get: () => agent },
      workingDirectory: { get: () => cwd },
      get: name => name === 'attachments' ? attachments : undefined,
    }, new MemoryStore())
    ctx.llm.registerAdapter([PROVIDER], adapter)
    ctx.effect(() => () => adapter.dispose())

    const models = await ctx.llm.listModels(PROVIDER)
    assert.deepEqual(models[0].inputModalities, ['text', 'image'])
    const prepared = await ctx.llm.prepareCall({ provider: PROVIDER, model: 'model-a', reasoningEffort: 'low' })
    assert.deepEqual(prepared.inputModalities, ['text', 'image'])

    const chunks = []
    for await (const chunk of prepared.stream({
      provider: PROVIDER,
      model: 'model-a',
      reasoningEffort: 'low',
      sessionId,
      messages: [{
        role: 'user',
        content: [
          { type: 'text', text: 'inspect this image' },
          {
            type: 'image',
            attachment: {
              attachmentId: 'sha256:cafebabe',
              mediaType: 'image/png',
              bytes: pngBytes.byteLength,
              width: 32,
              height: 32,
              name: 'ui.png',
            },
          },
        ],
      }],
    })) chunks.push(chunk)

    const text = chunks.filter(chunk => chunk.type === 'text-delta').map(chunk => chunk.text).join('')
    assert.equal(text, `images:image/png:${Buffer.from(pngBytes).toString('base64')}|inspect this image`)
    assert.equal(chunks.at(-1).type, 'finish')
    assert.equal(chunks.at(-1).reason.kind, 'stop')
  } finally {
    await ctx.fiber.dispose()
    await rm(cwd, { recursive: true, force: true })
  }
})
