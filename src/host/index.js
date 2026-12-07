import { Config, resolveConfig } from './config.js'
import { BindingStore } from './binding-store.js'
import { AntigravityNativeAdapter, PROVIDER } from './adapter.js'
import { AntigravityCompactCommand } from './compact-command.js'
import { ModelFamilyGuard } from './model-family-guard.js'
import { AntigravityQuotaService, QUOTA_ROUTE } from './quota-service.js'
import {
  antigravityTurnUsageProjectionDefinition,
  antigravityUsageProjectionDefinition,
} from './usage-projection.js'

export const name = 'antigravity-native'
export const inject = [
  'llm',
  'subprocess',
  'workingDirectory',
  'agentDefaultModel',
  'storageDomain',
  'approval',
  'agents',
]
export { Config }

export async function apply(ctx, input) {
  const config = resolveConfig(input)
  const store = await BindingStore.open(ctx)
  let registration
  let active = true
  const adapter = new AntigravityNativeAdapter(config, ctx, store, {
    onModelsUpdated: () => {
      if (active) registration?.replace([PROVIDER])
    },
  })
  const quotaService = new AntigravityQuotaService(config, ctx)
  try {
    registration = ctx.llm.registerAdapter([PROVIDER], adapter)
    ctx.on('loader/volatile-update', () => {
      const { changed, replaceModels } = adapter.syncConfig()
      if (changed) quotaService.invalidate()
      if (replaceModels && active) registration.replace([PROVIDER])
    })
    const guard = new ModelFamilyGuard(ctx, store)
    guard.install()
    const compactCommand = new AntigravityCompactCommand(ctx, adapter, store)
    compactCommand.install()
    if (typeof ctx.inject === 'function') {
      ctx.inject(['sessionProjections'], async scope => {
        try {
          await scope.sessionProjections.register(antigravityUsageProjectionDefinition)
          await scope.sessionProjections.register(antigravityTurnUsageProjectionDefinition)
        } catch (error) {
          ctx.logger?.warn?.(`antigravity-native: failed to register session usage projections: ${String(error)}`)
        }
      })
      ctx.inject(['connection'], scope => {
        if (typeof scope.connection?.fetch?.register !== 'function') return
        scope.effect(() => scope.connection.fetch.register({
          path: QUOTA_ROUTE,
          methods: ['GET'],
          requestBody: 'buffered',
          fetch: request => quotaService.handleRequest(request),
        }), 'antigravity-native: quota route')
      })
    }
    ctx.effect(() => () => {
      active = false
      quotaService.dispose()
      return adapter.dispose()
    }, 'antigravity-native: sessions and binding store')
  } catch (error) {
    await store.close()
    throw error
  }
}
