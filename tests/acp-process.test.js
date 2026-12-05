import assert from 'node:assert/strict'
import test from 'node:test'
import { acpArguments } from '../src/host/acp-process.js'

test('passes only the acp subcommand when neither option is enabled', () => {
  assert.deepEqual(acpArguments({ sandbox: false, autoApproveTools: false }), ['acp'])
})

test('adds --sandbox on its own', () => {
  assert.deepEqual(acpArguments({ sandbox: true, autoApproveTools: false }), ['acp', '--sandbox'])
})

test('adds --dangerously-skip-permissions on its own', () => {
  assert.deepEqual(acpArguments({ sandbox: false, autoApproveTools: true }), ['acp', '--dangerously-skip-permissions'])
})

test('combines both flags without changing their order', () => {
  assert.deepEqual(acpArguments({ sandbox: true, autoApproveTools: true }), [
    'acp',
    '--sandbox',
    '--dangerously-skip-permissions',
  ])
})
