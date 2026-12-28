import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import semver from 'semver'

const pkg = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8'))
const SUPPORTED = ['0.3.0-rc.1', '0.3.0-rc.5', '0.3.0', '0.3.9', '0.4.0-alpha.1', '0.4.0-beta.1', '0.4.0-rc.1', '0.4.0', '0.4.9']
const UNSUPPORTED = ['0.2.2-rc.5', '0.5.0-alpha.1', '0.5.0']

test('every DSH peer range admits 0.3.x and 0.4.x, including prereleases and stable, and rejects 0.2/0.5', () => {
  const dshPeers = Object.entries(pkg.peerDependencies ?? {}).filter(([name]) => name.startsWith('@deepseek-ai/dsh-'))
  assert.ok(dshPeers.length > 0)
  for (const [name, range] of dshPeers) {
    for (const version of SUPPORTED) assert.ok(semver.satisfies(version, range), `${name} must accept ${version}`)
    for (const version of UNSUPPORTED) assert.ok(!semver.satisfies(version, range), `${name} must reject ${version}`)
  }
})

test('the direct storage-domain dependency stays aligned with the DSH peer ranges', () => {
  const range = pkg.dependencies?.['@deepseek-ai/dsh-storage-domain']
  assert.ok(range)
  for (const version of SUPPORTED) assert.ok(semver.satisfies(version, range), `storage-domain must accept ${version}`)
  for (const version of UNSUPPORTED) assert.ok(!semver.satisfies(version, range), `storage-domain must reject ${version}`)
})

test('the Cordis peer accepts the 0.4 prerelease host while retaining 0.3 support', () => {
  const range = pkg.peerDependencies?.['@deepseek-ai/cordis']
  assert.ok(range)
  for (const version of ['4.2.1', '4.2.2-alpha.3', '4.2.2', '4.3.0']) assert.ok(semver.satisfies(version, range), `cordis must accept ${version}`)
})
