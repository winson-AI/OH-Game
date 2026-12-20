import { test, type TestContext } from 'node:test'
import assert from 'node:assert/strict'
import { constants, generateKeyPairSync, sign } from 'node:crypto'
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { request } from 'node:http'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { once } from 'node:events'
import { CALLBACK_PATH, createCallbackServer } from '../server/huawei-callback/index.mjs'

// Ephemeral keys only. No production configuration or Huawei accounts.
const { privateKey, publicKey } = generateKeyPairSync('rsa', { modulusLength: 2048 })
const app = '123456789'
const player = 'demo player-测试_~+/!*'
const playerEncoded = 'demo+player-%E6%B5%8B%E8%AF%95_%7E%2B%2F%21*'
const event = (appIds?: string[]) => {
  // Independent, literal Java URLEncoder fixture for all punctuation, spaces
  // and multibyte characters. Preserve list ordering on the wire.
  const message = (appIds ? 'appIds=' + appIds.join('%2C') + '&' : '') + 'teamPlayerId=' + playerEncoded
  const signature = sign('sha256', Buffer.from(message), {
    key: privateKey, padding: constants.RSA_PKCS1_PSS_PADDING, saltLength: 32,
  })
  return { teamPlayerId: player, sign: encodeURIComponent(signature.toString('base64')), appIds }
}

function config(t: TestContext, dedicated = false) {
  const dir = mkdtempSync(join(tmpdir(), 'yunq-callback-'))
  t.after(() => rmSync(dir, { force: true, recursive: true }))
  const file = join(dir, 'game-public.pem')
  const key = publicKey.export({ type: 'spki', format: 'der' })
  writeFileSync(file, dedicated ? key.toString('base64') : publicKey.export({ type: 'spki', format: 'pem' }))
  return { HUAWEI_GAME_APP_ID: app, HUAWEI_GAME_PUBLIC_KEY_FILE: file, HUAWEI_GAME_DEDICATED_KEY: String(dedicated) }
}

async function fixture(t: TestContext, dedicated = false) {
  const server = createCallbackServer(config(t, dedicated))
  server.listen(0, '127.0.0.1')
  await once(server, 'listening')
  t.after(() => { server.close(); server.closeAllConnections() })
  const address = server.address()
  assert.ok(address && typeof address === 'object')
  const url = 'http://127.0.0.1:' + address.port + CALLBACK_PATH
  async function send(body: unknown, result: number, status = 200, mime = 'application/json; charset=UTF-8') {
    const response = await fetch(url, {
      method: 'POST', headers: { 'content-type': mime },
      body: typeof body === 'string' ? body : JSON.stringify(body),
    })
    assert.equal(response.status, status)
    assert.match(response.headers.get('content-type')!, /^application\/json/)
    assert.equal(response.headers.get('cache-control'), 'no-store')
    assert.deepEqual(await response.json(), { result })
  }
  return { url, send }
}

test('callback refuses missing or incorrect application and public key settings', t => {
  const env = config(t)
  assert.throws(() => createCallbackServer({}))
  assert.throws(() => createCallbackServer({ HUAWEI_GAME_APP_ID: app }))
  assert.throws(() => createCallbackServer({ ...env, HUAWEI_GAME_APP_ID: 'fake' }))
  writeFileSync(env.HUAWEI_GAME_PUBLIC_KEY_FILE, 'invalid key')
  assert.throws(() => createCallbackServer(env))
  const ec = generateKeyPairSync('ec', { namedCurve: 'P-256' })
  writeFileSync(env.HUAWEI_GAME_PUBLIC_KEY_FILE, ec.publicKey.export({ type: 'spki', format: 'der' }))
  assert.throws(() => createCallbackServer(env))
})

test('callback accepts a signed matching notification and duplicate deliveries idempotently', async t => {
  const { send } = await fixture(t)
  const message = event(['987', app, '123'])
  await send(message, 0)
  await Promise.all([send(message, 0), send(message, 0)])
  await send({ ...message, sign: decodeURIComponent(message.sign) }, 0)
  await send({ ...message, appIds: [app, '987', '123'] }, 1)
  await send({ ...message, teamPlayerId: 'different' }, 1)
  await send({ ...message, sign: '%xx' }, 1)
  await send({ ...message, sign: 'AAAA' }, 1)
})

test('callback uses app scope after verification and refuses ambiguous scope by default', async t => {
  const { send } = await fixture(t)
  await send(event(['987']), 3)
  await send(event([]), 3)
  await send(event(), 3)
  const dedicated = await fixture(t, true)
  await dedicated.send(event(), 0)
  await dedicated.send(event([]), 3)
  await dedicated.send(event(['987']), 3)
  await dedicated.send({ ...event(), teamPlayerId: 'other' }, 1)
})

test('callback rejects wrong routes, methods, oversized bodies and non-protocol fields', async t => {
  const { send, url } = await fixture(t)
  const correct = event([app])
  assert.equal((await fetch(url + '/other')).status, 404)
  assert.equal((await fetch(url)).status, 405)
  await send(correct, 98, 415, 'text/plain')
  await send('x'.repeat(17000), 98, 413)
  for (const data of [null, 'not-json', [], {}, { ...correct, sign: '' }, { ...correct, extra: 'ignored?' },
    { ...correct, teamPlayerId: 'x'.repeat(257) }, { ...correct, teamPlayerId: '\uD800' },
    { ...correct, appIds: [Number(app)] }, { ...correct, appIds: app }]) await send(data, 98)
})

test('callback bounds a stalled request and chunked input without Content-Length', async t => {
  const { url } = await fixture(t)
  for (const [chunk, expected] of [['{', 2], ['x'.repeat(17000), 98]] as const) {
    const req = request(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, agent: false })
    req.setTimeout(2500, () => req.destroy(new Error('No reply within deadline')))
    try {
      const answer = once(req, 'response')
      req.write(chunk)
      const [res] = await answer
      let reply = ''
      for await (const part of res) reply += part
      assert.deepEqual(JSON.parse(reply), { result: expected })
    } finally { req.destroy() }
  }
})
