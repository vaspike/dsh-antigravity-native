import { resolveDiscoveryWorkspace, snapshotConfig } from './config.js'
import { isLocalDeployment } from './deployment.js'

export const QUOTA_ROUTE = '/api/antigravity-native/quota'
export const DEFAULT_QUOTA_CACHE_TTL_MS = 60 * 1000

function clampFraction(value) {
  if (typeof value !== 'number' || !Number.isFinite(value)) return undefined
  return Math.max(0, Math.min(1, value))
}

function normalizeResetTime(value) {
  if (typeof value !== 'string' || !value.trim()) return null
  const ms = Date.parse(value)
  if (!Number.isFinite(ms) || ms <= 0) return null
  return new Date(ms).toISOString()
}

function parseJsonOutput(stdout) {
  const trimmed = String(stdout ?? '').trim()
  if (!trimmed) throw new Error('Antigravity returned empty quota output.')
  try {
    return JSON.parse(trimmed)
  } catch {
    const lines = trimmed.split(/\r?\n/).map(line => line.trim()).filter(Boolean)
    for (let index = lines.length - 1; index >= 0; index -= 1) {
      if (!lines[index].startsWith('{')) continue
      try {
        return JSON.parse(lines[index])
      } catch {
        // Try earlier lines.
      }
    }
    throw new Error('Antigravity returned invalid JSON quota output.')
  }
}

export function parseAgyQuotaOutput(stdout, now = Date.now()) {
  const payload = parseJsonOutput(stdout)
  if (payload?.status && payload.status !== 'SUCCESS') {
    const detail = typeof payload.error === 'string' && payload.error.trim()
      ? payload.error.trim()
      : `status ${payload.status}`
    throw new Error(`Antigravity quota query failed (${detail}).`)
  }
  const data = payload?.command?.data
  if (!data || !Array.isArray(data.groups)) {
    throw new Error('Antigravity quota output is missing quota groups.')
  }
  const groups = []
  for (const rawGroup of data.groups) {
    if (!rawGroup || typeof rawGroup.name !== 'string' || !rawGroup.name.trim()) continue
    const buckets = []
    for (const rawBucket of Array.isArray(rawGroup.buckets) ? rawGroup.buckets : []) {
      const remainingFraction = clampFraction(rawBucket?.remaining_fraction)
      if (remainingFraction === undefined) continue
      const window = typeof rawBucket.window === 'string' && rawBucket.window.trim()
        ? rawBucket.window.trim()
        : typeof rawBucket.id === 'string' && rawBucket.id.trim()
          ? rawBucket.id.trim()
          : 'unknown'
      const id = typeof rawBucket.id === 'string' && rawBucket.id.trim()
        ? rawBucket.id.trim()
        : `${rawGroup.name}:${window}`
      const name = typeof rawBucket.name === 'string' && rawBucket.name.trim()
        ? rawBucket.name.trim()
        : window
      buckets.push({
        id,
        name,
        window,
        remainingFraction,
        remainingPercent: Math.round(remainingFraction * 100),
        resetTime: normalizeResetTime(rawBucket.reset_time),
        ...(typeof rawBucket.description === 'string' && rawBucket.description.trim()
          ? { description: rawBucket.description.trim() }
          : {}),
      })
    }
    if (buckets.length === 0) continue
    groups.push({
      name: rawGroup.name.trim(),
      ...(typeof rawGroup.description === 'string' && rawGroup.description.trim()
        ? { description: rawGroup.description.trim() }
        : {}),
      buckets,
    })
  }
  return {
    fetchedAt: now,
    ...(typeof data.description === 'string' && data.description.trim()
      ? { description: data.description.trim() }
      : {}),
    groups,
  }
}

async function readStreamText(stream) {
  if (!stream) return ''
  const chunks = []
  for await (const chunk of stream) {
    chunks.push(typeof chunk === 'string' ? Buffer.from(chunk) : chunk)
  }
  return Buffer.concat(chunks).toString('utf8')
}

function classifyQuotaError(error) {
  if (error?.code === 'ACP_NON_LOCALHOST_DISABLED') {
    return { status: 403, code: 'ACP_NON_LOCALHOST_DISABLED', message: error.message }
  }
  if (error?.code === 'ACP_QUOTA_TIMEOUT') {
    return { status: 504, code: 'ACP_QUOTA_TIMEOUT', message: error.message }
  }
  if (error?.code === 'ACP_DISPOSED') {
    return { status: 503, code: 'ACP_DISPOSED', message: error.message }
  }
  const message = error instanceof Error && error.message
    ? error.message
    : 'Failed to query Antigravity quota.'
  return { status: 503, code: 'ACP_QUOTA_UNAVAILABLE', message }
}

/**
 * Fetches and caches Antigravity 5-hour and weekly quota via `agy usage --json`.
 * Uses the existing agy CLI login with single-flight deduplication and TTL caching.
 */
export class AntigravityQuotaService {
  constructor(config, ctx, options = {}) {
    this.config = config
    this.ctx = ctx
    this.cacheTtlMs = options.cacheTtlMs ?? DEFAULT_QUOTA_CACHE_TTL_MS
    this.now = options.now ?? (() => Date.now())
    this.cached = undefined
    this.inFlight = undefined
    this.inFlightGeneration = 0
    this.generation = 0
    this.activeControllers = new Set()
    this.disposed = false
  }

  invalidate() {
    this.generation += 1
    this.cached = undefined
  }

  assertAllowed(config) {
    if (this.disposed) {
      const error = new Error('Antigravity quota service has been disposed.')
      error.code = 'ACP_DISPOSED'
      throw error
    }
    if (!config.allowNonLocalhost && !isLocalDeployment(this.ctx)) {
      const error = new Error('Antigravity quota is disabled on a non-localhost DSH listener. Enable Allow non-localhost deployments in Settings → Antigravity first.')
      error.code = 'ACP_NON_LOCALHOST_DISABLED'
      throw error
    }
  }

  async getQuota({ forceRefresh = false, signal } = {}) {
    const config = snapshotConfig(this.config)
    this.assertAllowed(config)
    const now = this.now()
    if (!forceRefresh && this.cached && (now - this.cached.fetchedAt) < this.cacheTtlMs) {
      return this.cached
    }
    if (this.inFlight && this.inFlightGeneration === this.generation) {
      return this.#awaitWithSignal(this.inFlight, signal)
    }
    const generation = this.generation
    const task = this.#runUsageCommand(config).then(
      quota => {
        if (!this.disposed && generation === this.generation) this.cached = quota
        return quota
      },
    ).finally(() => {
      if (this.inFlight === task) this.inFlight = undefined
    })
    this.inFlight = task
    this.inFlightGeneration = generation
    return this.#awaitWithSignal(task, signal)
  }

  #awaitWithSignal(promise, signal) {
    if (!signal) return promise
    if (signal.aborted) return Promise.reject(new Error('Antigravity quota request was cancelled.'))
    return new Promise((resolve, reject) => {
      const onAbort = () => { reject(new Error('Antigravity quota request was cancelled.')) }
      signal.addEventListener('abort', onAbort, { once: true })
      promise.then(
        value => {
          signal.removeEventListener('abort', onAbort)
          resolve(value)
        },
        error => {
          signal.removeEventListener('abort', onAbort)
          reject(error)
        },
      )
    })
  }

  async #runUsageCommand(config) {
    const runtime = this.ctx.subprocess
    const executable = await runtime.resolveExecutable(config.binaryPath)
    const child = runtime.spawn({
      argv: [executable, 'usage', '--json'],
      cwd: resolveDiscoveryWorkspace(config),
      stdio: { stdin: 'pipe', stdout: 'pipe', stderr: 'pipe' },
      graceMs: config.stopGraceMs,
    })
    child.stdin?.end()
    const controller = new AbortController()
    this.activeControllers.add(controller)
    let timedOut = false
    const timer = setTimeout(() => {
      timedOut = true
      controller.abort()
      child.terminate()
    }, config.requestTimeoutMs)
    timer.unref?.()
    const onAbort = () => { child.terminate() }
    controller.signal.addEventListener('abort', onAbort, { once: true })
    try {
      const [stdout, stderr, exit] = await Promise.all([
        readStreamText(child.stdout),
        readStreamText(child.stderr),
        child.waitForExit(),
      ])
      if (timedOut) {
        const error = new Error('Timed out while querying Antigravity quota.')
        error.code = 'ACP_QUOTA_TIMEOUT'
        throw error
      }
      if (this.disposed) {
        const error = new Error('Antigravity quota service has been disposed.')
        error.code = 'ACP_DISPOSED'
        throw error
      }
      const exitCode = typeof exit === 'number' ? exit : exit?.code ?? exit?.exitCode ?? 0
      if (exitCode !== 0) {
        const detail = stderr.trim().split(/\r?\n/).filter(Boolean).at(-1)
        throw new Error(detail ? `agy usage failed: ${detail}` : `agy usage exited with code ${exitCode}.`)
      }
      return parseAgyQuotaOutput(stdout, this.now())
    } finally {
      clearTimeout(timer)
      controller.signal.removeEventListener('abort', onAbort)
      this.activeControllers.delete(controller)
    }
  }

  async handleRequest(request) {
    try {
      const url = new URL(request.url, 'http://localhost')
      const forceRefresh = url.searchParams.get('refresh') === '1'
        || url.searchParams.get('refresh') === 'true'
      const quota = await this.getQuota({ forceRefresh, signal: request.signal })
      return Response.json(
        { ok: true, quota },
        { status: 200, headers: { 'cache-control': 'no-store' } },
      )
    } catch (error) {
      const classified = classifyQuotaError(error)
      return Response.json(
        { ok: false, code: classified.code, message: classified.message },
        { status: classified.status, headers: { 'cache-control': 'no-store' } },
      )
    }
  }

  dispose() {
    this.disposed = true
    this.generation += 1
    this.cached = undefined
    for (const controller of this.activeControllers) controller.abort()
    this.activeControllers.clear()
  }
}
