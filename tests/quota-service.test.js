import assert from 'node:assert/strict'
import { PassThrough } from 'node:stream'
import test from 'node:test'
import { resolveConfig } from '../src/host/config.js'
import { AntigravityQuotaService, parseAgyQuotaOutput, QUOTA_ROUTE } from '../src/host/quota-service.js'

const sampleAgyUsageJson = JSON.stringify({
  conversation_id: '',
  status: 'SUCCESS',
  response: 'Gemini Models\tWeekly Limit Remaining\t81%\t2026-12-14T00:57:29Z\n',
  duration_seconds: 0,
  num_turns: 0,
  command: {
    name: 'usage',
    data: {
      description: 'Within each group, models share a weekly limit and a 5-hour limit.',
      groups: [
        {
          name: 'Gemini Models',
          description: 'Models within this group: Gemini 4 Neon, Gemini 4 Hydrogen',
          buckets: [
            {
              id: 'gemini-weekly',
              name: 'Weekly Limit Remaining',
              description: 'It will fully refresh in 6 days, 17 hours.',
              window: 'weekly',
              remaining_fraction: 0.8075,
              reset_time: '2026-12-14T00:57:29Z',
            },
            {
              id: 'gemini-5h',
              name: 'Five Hour Limit Remaining',
              description: 'It will fully refresh in 4 hours, 32 minutes.',
              window: '5h',
              remaining_fraction: 0.9426,
              reset_time: '2026-12-07T11:41:05Z',
            },
          ],
        },
        {
          name: 'Claude and GPT models',
          description: 'Models within this group: Claude Opus 5.5, Claude Sonnet 5.5',
          buckets: [
            {
              id: '3p-weekly',
              name: 'Weekly Limit Remaining',
              window: 'weekly',
              remaining_fraction: 1,
              reset_time: '1970-01-01T00:00:00Z',
            },
            {
              id: '3p-5h',
              name: 'Five Hour Limit Remaining',
              window: '5h',
              remaining_fraction: 1,
              reset_time: '1970-01-01T00:00:00Z',
            },
          ],
        },
      ],
    },
  },
})

test('parseAgyQuotaOutput normalizes groups, percentages, and filters epoch-zero reset times', () => {
  const parsed = parseAgyQuotaOutput(`non-json banner\n${sampleAgyUsageJson}\n`, 1700000000000)
  assert.equal(parsed.fetchedAt, 1700000000000)
  assert.equal(parsed.groups.length, 2)
  assert.deepEqual(parsed.groups[0].buckets[0], {
    id: 'gemini-weekly',
    name: 'Weekly Limit Remaining',
    window: 'weekly',
    remainingFraction: 0.8075,
    remainingPercent: 81,
    resetTime: '2026-12-14T00:57:29.000Z',
    description: 'It will fully refresh in 6 days, 17 hours.',
  })
  assert.equal(parsed.groups[0].buckets[1].remainingPercent, 94)
  assert.equal(parsed.groups[0].buckets[1].resetTime, '2026-12-07T11:41:05.000Z')
  assert.equal(parsed.groups[1].buckets[0].remainingPercent, 100)
  assert.equal(parsed.groups[1].buckets[0].resetTime, null)
  assert.equal(parsed.groups[1].buckets[1].resetTime, null)

  assert.throws(() => parseAgyQuotaOutput(''), /empty quota output/)
  assert.throws(() => parseAgyQuotaOutput('not-json'), /invalid JSON/)
  assert.throws(() => parseAgyQuotaOutput(JSON.stringify({ status: 'ERROR', error: 'auth expired' })), /auth expired/)
})

test('AntigravityQuotaService caches within TTL, deduplicates concurrent calls, honors refresh, and enforces local policy', async () => {
  let clock = 1000
  let spawns = 0
  let nextStdout = sampleAgyUsageJson
  let nextExitCode = 0
  let nextStderr = ''
  let releasePending
  let holdSpawn = false
  let hostAddress = '127.0.0.1'
  let allowNonLocalhost = false

  const runtime = {
    resolveExecutable: async binaryPath => `/bin/${binaryPath}`,
    spawn({ argv }) {
      spawns += 1
      assert.deepEqual(argv, ['/bin/agy', 'usage', '--json'])
      const stdin = new PassThrough()
      const stdout = new PassThrough()
      const stderr = new PassThrough()
      const exitPromise = new Promise(resolve => {
        const finish = () => {
          stdout.end(nextStdout)
          stderr.end(nextStderr)
          resolve({ code: nextExitCode })
        }
        if (holdSpawn) releasePending = finish
        else setImmediate(finish)
      })
      return {
        stdin,
        stdout,
        stderr,
        terminate: () => {},
        waitForExit: () => exitPromise,
      }
    },
  }

  const state = {
    generateTitle: false,
    showToolUpdates: true,
    binaryPath: 'agy',
    discoveryWorkspace: undefined,
    sandbox: true,
    autoApproveTools: false,
    allowNonLocalhost: false,
    subagentRoute: undefined,
    requestTimeoutMs: 5000,
    stopGraceMs: 1000,
    contextWindow: undefined,
    maxPromptBytes: 180000,
  }
  const refs = Object.fromEntries(Object.keys(state).map(key => [key, { get: () => state[key] }]))
  const configRefs = resolveConfig(refs)
  const ctx = {
    subprocess: runtime,
    get: name => name === 'webServer' ? { host: hostAddress } : undefined,
  }
  const service = new AntigravityQuotaService(configRefs, ctx, {
    cacheTtlMs: 60_000,
    now: () => clock,
  })

  // Concurrent calls share a single subprocess invocation.
  holdSpawn = true
  const first = service.handleRequest(new Request(`http://localhost${QUOTA_ROUTE}`))
  const second = service.handleRequest(new Request(`http://localhost${QUOTA_ROUTE}`))
  await new Promise(resolve => setImmediate(resolve))
  assert.equal(spawns, 1)
  releasePending()
  holdSpawn = false
  const [res1, res2] = await Promise.all([first, second])
  assert.equal(res1.status, 200)
  assert.equal(res2.status, 200)
  const body1 = await res1.json()
  assert.equal(body1.ok, true)
  assert.equal(body1.quota.groups[0].buckets[1].remainingPercent, 94)

  // Cached hit within TTL does not spawn agy again.
  clock += 30_000
  const cached = await service.handleRequest(new Request(`http://localhost${QUOTA_ROUTE}`))
  assert.equal(cached.status, 200)
  assert.equal(spawns, 1)

  // Explicit refresh=1 bypasses cache.
  const refreshed = await service.handleRequest(new Request(`http://localhost${QUOTA_ROUTE}?refresh=1`))
  assert.equal(refreshed.status, 200)
  assert.equal(spawns, 2)

  // Non-localhost listener is refused unless allowNonLocalhost is enabled.
  hostAddress = '0.0.0.0'
  const blocked = await service.handleRequest(new Request(`http://localhost${QUOTA_ROUTE}?refresh=1`))
  assert.equal(blocked.status, 403)
  assert.equal((await blocked.json()).code, 'ACP_NON_LOCALHOST_DISABLED')
  assert.equal(spawns, 2)

  state.allowNonLocalhost = true
  const allowed = await service.handleRequest(new Request(`http://localhost${QUOTA_ROUTE}?refresh=1`))
  assert.equal(allowed.status, 200)
  assert.equal(spawns, 3)

  // CLI failure returns 503 JSON with message instead of throwing.
  nextExitCode = 1
  nextStderr = 'not signed in\n'
  const failed = await service.handleRequest(new Request(`http://localhost${QUOTA_ROUTE}?refresh=1`))
  assert.equal(failed.status, 503)
  const failedBody = await failed.json()
  assert.equal(failedBody.ok, false)
  assert.equal(failedBody.code, 'ACP_QUOTA_UNAVAILABLE')
  assert.match(failedBody.message, /not signed in/)

  service.dispose()
})
