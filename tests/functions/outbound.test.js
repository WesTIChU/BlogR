import assert from 'node:assert/strict'
import test from 'node:test'
import { onRequestGet, onRequestPost } from '../../functions/api/outbound.js'

/* global Request */

const post = (url, env, headers = {}) =>
  onRequestPost({
    request: new Request('https://blogr.directory/api/outbound', {
      method: 'POST',
      headers: { 'content-type': 'application/json', ...headers },
      body: JSON.stringify({ url })
    }),
    env
  })

test('tracks a listed URL through POST exactly once per request', async () => {
  let sql = ''
  let bound = []
  const env = {
    OUTBOUND_CLICKS: {
      prepare(statement) {
        sql = statement
        return {
          bind(...values) {
            bound = values
            return { run: async () => ({ success: true }) }
          }
        }
      }
    }
  }
  const response = await post('https://wheelsbot.dev/', env)
  assert.equal(response.status, 204)
  assert.match(sql, /reliable_clicks/)
  assert.match(sql, /reliable_clicks = outbound_clicks\.reliable_clicks \+ 1/)
  assert.equal(bound[0], 'https://wheelsbot.dev/')
})

test('tracks a listed community URL through the same D1 counter', async () => {
  let boundKey
  const env = {
    OUTBOUND_CLICKS: {
      prepare() {
        return {
          bind(key) {
            boundKey = key
            return { run: async () => ({ success: true }) }
          }
        }
      }
    }
  }
  const response = await post('https://forums.overclockers.co.uk/', env)
  assert.equal(response.status, 204)
  assert.equal(boundKey, 'https://forums.overclockers.co.uk/')
})

test('rejects unlisted destinations without touching D1', async () => {
  let called = false
  const response = await post('https://evil.example/', {
    OUTBOUND_CLICKS: {
      prepare() {
        called = true
      }
    }
  })
  assert.equal(response.status, 404)
  assert.equal(called, false)
})

test('GET requests never increment counters', async () => {
  const response = await onRequestGet({
    request: new Request(
      'https://blogr.directory/api/outbound?url=https%3A%2F%2Fwheelsbot.dev%2F'
    ),
    env: {
      OUTBOUND_CLICKS: {
        prepare() {
          throw new Error('GET must not touch D1')
        }
      }
    }
  })
  assert.equal(response.status, 405)
})

test('obvious automated clients are rejected', async () => {
  const response = await post(
    'https://wheelsbot.dev/',
    {},
    { 'user-agent': 'Googlebot/2.1' }
  )
  assert.equal(response.status, 403)
})
