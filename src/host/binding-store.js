import { defineDomain, domainTable } from '@deepseek-ai/dsh-storage-domain'
import { z } from 'zod'

const bindingSchema = z.object({
  agySessionId: z.string().min(1),
  cwd: z.string().min(1),
  forwardedUserCount: z.number().int().nonnegative(),
  lastUserSignature: z.string(),
})

const modelContextSchema = z.object({
  contextWindow: z.number().int().positive(),
})

export const bindingDomain = defineDomain({
  name: 'antigravity_native',
  version: 1,
  tables: { bindings: domainTable(bindingSchema) },
})

export const modelContextDomain = defineDomain({
  name: 'antigravity_native_models',
  version: 1,
  invalidRecords: 'backup-and-skip',
  tables: { context_windows: domainTable(modelContextSchema) },
})

export class BindingStore {
  constructor(domain, modelDomain) {
    this.domain = domain
    this.table = domain.table('bindings')
    this.modelDomain = modelDomain
    this.contextWindows = modelDomain?.table('context_windows')
  }

  static async open(ctx) {
    const domain = await ctx.storageDomain.open(bindingDomain)
    try {
      const modelDomain = await ctx.storageDomain.open(modelContextDomain)
      return new BindingStore(domain, modelDomain)
    } catch (error) {
      await domain.close()
      throw error
    }
  }

  get(sessionId) {
    return this.table.get(sessionId)
  }

  async put(sessionId, record) {
    await this.table.put(sessionId, record)
  }

  getContextWindow(model) {
    return this.contextWindows?.get(model)?.contextWindow
  }

  async putContextWindow(model, contextWindow) {
    if (!this.contextWindows) return
    await this.contextWindows.put(model, { contextWindow })
  }

  async clearContextWindows() {
    if (!this.contextWindows) return
    const keys = [...this.contextWindows.keys()]
    if (keys.length > 0) await this.contextWindows.deleteMany(keys)
  }

  async close() {
    await Promise.allSettled([
      this.domain.close(),
      this.modelDomain?.close(),
    ])
  }
}
