import test from 'node:test'
import assert from 'node:assert/strict'

test('local runner evaluates solve and reports errors', async () => {
  const messages = []
  globalThis.self = { postMessage: message => messages.push(message) }
  try {
    await import('./runner.worker.js')
    self.onmessage({ data: { code: 'function solve(input) { console.log(input); return Number(input) * 2 }', input: '5' } })
    assert.deepEqual(messages.pop(), { logs: ['5'], result: '10' })
    self.onmessage({ data: { code: 'const value = 1', input: '' } })
    assert.match(messages.pop().error, /solve/)
    self.onmessage({ data: { code: 'function solve() { throw new Error("test") }', input: '' } })
    assert.equal(messages.pop().error, 'test')
  } finally {
    delete globalThis.self
  }
})
