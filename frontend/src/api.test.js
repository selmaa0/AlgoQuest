import test from 'node:test'
import assert from 'node:assert/strict'
import { api } from './api.js'

test('sends JSON and bearer authorization', async t => {
  const fetchMock = t.mock.method(globalThis, 'fetch', async () => new Response('{"id":1}', { status: 200 }))
  assert.deepEqual(await api('/api/users/me', { method: 'PUT', token: 'test', body: { username: 'salma' } }), { id: 1 })
  const [path, options] = fetchMock.mock.calls[0].arguments
  assert.equal(path, '/api/users/me')
  assert.equal(options.headers.Authorization, 'Bearer test')
  assert.equal(options.headers['Content-Type'], 'application/json')
  assert.equal(options.body, '{"username":"salma"}')
})

test('reports forbidden responses', async t => {
  t.mock.method(globalThis, 'fetch', async () => new Response('', { status: 403 }))
  await assert.rejects(api('/api/challenges'), /droits nécessaires/)
})

test('accepts an empty delete response', async t => {
  t.mock.method(globalThis, 'fetch', async () => new Response(null, { status: 204 }))
  assert.equal(await api('/api/challenges/1', { method: 'DELETE' }), null)
})
