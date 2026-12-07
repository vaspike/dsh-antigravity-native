import assert from 'node:assert/strict'
import test from 'node:test'
import { Config, resolveConfig, resolveDiscoveryWorkspace, snapshotConfig } from '../src/host/config.js'

test('leaves discoveryWorkspace unset by default and resolves the fallback explicitly', () => {
  const config = resolveConfig()
  assert.equal(config.generateTitle, false)
  assert.equal(config.showToolUpdates, true)
  assert.equal(config.allowNonLocalhost, false)
  assert.equal(config.contextWindow, undefined)
  assert.equal(config.discoveryWorkspace, undefined)
  assert.equal(resolveDiscoveryWorkspace(config), process.cwd())
})

test('honors an explicit discoveryWorkspace and rejects a blank override', () => {
  const config = resolveConfig({ generateTitle: false, discoveryWorkspace: '/tmp/custom-workspace' })
  assert.equal(config.generateTitle, false)
  assert.equal(resolveDiscoveryWorkspace(config), '/tmp/custom-workspace')
  assert.throws(() => resolveConfig({ discoveryWorkspace: '   ' }), /must not be empty when configured/)
  assert.equal(resolveConfig({ contextWindow: 250000 }).contextWindow, 250000)
  assert.throws(() => resolveConfig({ contextWindow: 0 }), /must be a positive integer/)
})

test('exposes every preference as a live-editable volatile field', () => {
  const keys = [
    'generateTitle', 'showToolUpdates', 'binaryPath', 'discoveryWorkspace', 'sandbox', 'autoApproveTools',
    'allowNonLocalhost', 'subagentRoute', 'requestTimeoutMs', 'stopGraceMs', 'contextWindow', 'maxPromptBytes',
  ]
  assert.deepEqual(Object.keys(Config.dict).sort(), keys.sort())
  for (const key of keys) assert.equal(Config.dict[key].meta.volatile, true, `${key} must be volatile`)
})

test('keeps Loader-owned references and reads their current validated values', () => {
  const values = {
    generateTitle: true,
    showToolUpdates: true,
    binaryPath: 'agy',
    discoveryWorkspace: undefined,
    sandbox: true,
    autoApproveTools: false,
    allowNonLocalhost: false,
    subagentRoute: undefined,
    requestTimeoutMs: 30000,
    stopGraceMs: 5000,
    contextWindow: 110000,
    maxPromptBytes: 180000,
  }
  const references = Object.fromEntries(Object.entries(values).map(([key]) => [key, { get: () => values[key] }]))
  const config = resolveConfig(references)
  const snapshot = snapshotConfig(config)
  assert.equal(config.generateTitle, true)
  values.generateTitle = false
  values.discoveryWorkspace = '/tmp/next-workspace'
  assert.equal(config.generateTitle, false)
  assert.equal(snapshot.generateTitle, true)
  assert.equal(snapshot.discoveryWorkspace, undefined)
  assert.equal(resolveDiscoveryWorkspace(config), '/tmp/next-workspace')
  values.requestTimeoutMs = 0
  assert.throws(() => config.requestTimeoutMs, /must be a positive integer/)
})
