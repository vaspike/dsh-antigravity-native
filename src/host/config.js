import z from '@deepseek-ai/schemastery'

export const DEFAULT_CONTEXT_WINDOW = 200000

export const Config = z.object({
  generateTitle: z.boolean().default(false).volatile(),
  showToolUpdates: z.boolean().default(true).volatile(),
  binaryPath: z.string().default('agy').volatile(),
  discoveryWorkspace: z.string().volatile(),
  sandbox: z.boolean().default(true).volatile(),
  autoApproveTools: z.boolean().default(false).volatile(),
  allowNonLocalhost: z.boolean().default(false).volatile(),
  subagentRoute: z.string().volatile(),
  requestTimeoutMs: z.natural().default(30000).volatile(),
  stopGraceMs: z.natural().default(5000).volatile(),
  contextWindow: z.natural().volatile(),
  maxPromptBytes: z.natural().default(180000).volatile(),
})

const configKeys = [
  'generateTitle', 'showToolUpdates', 'binaryPath', 'discoveryWorkspace', 'sandbox', 'autoApproveTools',
  'allowNonLocalhost', 'subagentRoute', 'requestTimeoutMs', 'stopGraceMs', 'contextWindow', 'maxPromptBytes',
]
const numericKeys = new Set(['requestTimeoutMs', 'stopGraceMs', 'contextWindow', 'maxPromptBytes'])

function read(value) {
  return typeof value?.get === 'function' ? value.get() : value
}

function validateField(key, value) {
  if (key === 'contextWindow' && value === undefined) return
  if (numericKeys.has(key)) {
    if (!Number.isSafeInteger(value) || value <= 0 || value > 2147483647) {
      throw new Error(`${key} must be a positive integer no greater than 2147483647`)
    }
    return
  }
  if (key === 'generateTitle' || key === 'showToolUpdates' || key === 'sandbox'
    || key === 'autoApproveTools' || key === 'allowNonLocalhost') {
    if (typeof value !== 'boolean') throw new Error(`${key} must be a boolean`)
    return
  }
  if (key === 'binaryPath' && (typeof value !== 'string' || !value.trim())) {
    throw new Error('binaryPath must not be empty')
  }
  if (key === 'subagentRoute' && value !== undefined) parseSubagentRoute(value)
  if (key === 'discoveryWorkspace' && value !== undefined && (typeof value !== 'string' || !value.trim())) {
    throw new Error('discoveryWorkspace must not be empty when configured')
  }
}

export function parseSubagentRoute(value) {
  if (value === undefined) return undefined
  const match = typeof value === 'string' && /^([\w.-]+)\/([^\s]+)$/.exec(value)
  if (!match || /antigravity|(^|[-_.])agy($|[-_.])/i.test(match[1])) {
    throw new Error('subagentRoute must be a non-Antigravity DSH provider/model')
  }
  return { provider: match[1], model: match[2] }
}

export function resolveConfig(input = {}) {
  const hasReferences = Object.values(input).some(value => typeof value?.get === 'function')
  // Reparsing Loader-owned volatile values would detach their stable references.
  const parsed = hasReferences ? input : Config(input)
  const config = {}
  for (const key of configKeys) {
    Object.defineProperty(config, key, {
      enumerable: true,
      get: () => {
        const value = read(parsed[key])
        validateField(key, value)
        return value
      },
    })
  }
  for (const key of configKeys) void config[key]
  return Object.freeze(config)
}

/** Capture one immutable configuration generation for model preparation and dispatch. */
export function snapshotConfig(config) {
  return Object.freeze(Object.fromEntries(configKeys.map(key => [key, config[key]])))
}

/** Resolve the fallback explicitly; ordinary Sessions use their own DSH workspace. */
export function resolveDiscoveryWorkspace(config) {
  return config.discoveryWorkspace ?? process.cwd()
}
