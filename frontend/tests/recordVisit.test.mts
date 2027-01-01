import assert from 'node:assert/strict'
import test from 'node:test'
import { recordVisit } from '../src/services/catalog/recordVisit.ts'

test('static visits go to the API once per session day, without credentials or a CSRF request', async (t) => {
  const store = new Map<string, string>()
  const original = Object.getOwnPropertyDescriptor(globalThis, 'sessionStorage')
  Object.defineProperty(globalThis, 'sessionStorage', {
    configurable: true,
    value: {
      getItem: (key: string) => store.get(key),
      setItem: (key: string, value: string) => store.set(key, value),
    },
  })
  t.after(() => {
    if (original) Object.defineProperty(globalThis, 'sessionStorage', original)
    else Reflect.deleteProperty(globalThis, 'sessionStorage')
  })
  const calls: string[] = []
  t.mock.method(globalThis, 'fetch', async (url: string, init: RequestInit) => {
    calls.push(url)
    assert.equal(init.credentials, 'omit')
    assert.equal(init.method, 'POST')
    assert.equal(init.body, '{}')
    return new Response(null, { status: 204 })
  })
  await recordVisit('https://api.example.org', 'sample-mini-modern', true)
  await recordVisit('https://api.example.org', 'sample-mini-modern', true)
  assert.deepEqual(calls, [
    'https://api.example.org/api/v1/public-visits/sample-mini-modern/?demo=1',
  ])
})
