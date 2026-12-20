// Huawei Game Service Kit: 解绑账号通知. Only for the local-save edition.
// TLS terminates at the public reverse proxy. Never log notification bodies.
import { constants, createPublicKey, verify } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { createServer } from 'node:http'

export const CALLBACK_PATH = '/huawei/game/unbind'
const BODY_LIMIT = 16 * 1024
const RESPONSE_MS = 750
const isAppId = id => typeof id === 'string' && /^[1-9][0-9]{0,31}$/.test(id)

function base64(text) {
  const bytes = Buffer.from(text, 'base64')
  if (!bytes.length || bytes.toString('base64') !== text) throw new Error('Invalid encoding')
  return bytes
}

function gamePublicKey(file) {
  if (!file) throw new Error('Game public key required')
  const input = readFileSync(file)
  const text = input.toString('utf8').trim()
  const pem = /^-----BEGIN PUBLIC KEY-----\s+([A-Za-z0-9+/=\s]+)-----END PUBLIC KEY-----$/.exec(text)
  const der = input[0] === 0x30 ? input : base64((pem?.[1] ?? text).replace(/\s/g, ''))
  // Require X.509 SubjectPublicKeyInfo. Do not implicitly load a private key.
  const key = createPublicKey({ key: der, format: 'der', type: 'spki' })
  if (key.asymmetricKeyType !== 'rsa' || !key.export({ format: 'der', type: 'spki' }).equals(der)) {
    throw new Error('Expected RSA game public key')
  }
  return key
}

function checkEvent(body, appId, key, dedicatedKey) {
  if (!body || typeof body !== 'object' || Array.isArray(body) ||
      Object.keys(body).some(k => !['appIds', 'teamPlayerId', 'sign'].includes(k))) return 98
  const { appIds, teamPlayerId, sign } = body
  if (typeof teamPlayerId !== 'string' || !teamPlayerId.trim() || teamPlayerId.length > 256 ||
      !teamPlayerId.isWellFormed() || typeof sign !== 'string' || !sign ||
      (appIds !== undefined && (!Array.isArray(appIds) || !appIds.every(isAppId)))) return 98

  // Match Huawei's Java example: ASCII field order, comma-joined IDs (not
  // sorted), application/x-www-form-urlencoded UTF-8 values. Exclude sign.
  const signed = new URLSearchParams()
  if (appIds !== undefined) signed.set('appIds', appIds.join(','))
  signed.set('teamPlayerId', teamPlayerId)
  let signature
  try { signature = base64(decodeURIComponent(sign)) } catch { return 1 }
  if (!verify('sha256', Buffer.from(signed.toString()), {
    key, padding: constants.RSA_PKCS1_PSS_PADDING, saltLength: constants.RSA_PSS_SALTLEN_DIGEST,
  }, signature)) return 1
  if (appIds === undefined ? !dedicatedKey : !appIds.includes(appId)) return 3

  // No developer account, bindings, remote game saves or player records
  // exist here. Acknowledgement is idempotent, including Huawei retries.
  // It does not erase data on a player's device. Add durable cleanup BEFORE
  // success if the product ever starts keeping server-side player data.
  return 0
}

export function createCallbackServer(env = process.env) {
  const appId = env.HUAWEI_GAME_APP_ID
  if (!isAppId(appId)) throw new Error('Valid game APP ID required')
  const key = gamePublicKey(env.HUAWEI_GAME_PUBLIC_KEY_FILE)
  const dedicatedKey = env.HUAWEI_GAME_DEDICATED_KEY === 'true'
  return createServer({
    maxHeaderSize: 8192, headersTimeout: 1000, requestTimeout: 2000, connectionsCheckingInterval: 500,
  }, (req, res) => {
    let read = 0
    const chunks = []
    const started = performance.now()
    const timer = setTimeout(() => finish(2), RESPONSE_MS)
    res.once('close', () => clearTimeout(timer))
    function finish(result, status = 200) {
      clearTimeout(timer)
      if (res.writableEnded || res.destroyed) return
      if (!req.complete) {
        res.shouldKeepAlive = false
        req.resume()
      }
      res.writeHead(status, { 'Content-Type': 'application/json;charset=UTF-8', 'Cache-Control': 'no-store' })
      res.end(JSON.stringify({ result }))
    }
    req.on('error', () => finish(95))
    if (req.url !== CALLBACK_PATH) return finish(96, 404)
    if (req.method !== 'POST') {
      res.setHeader('Allow', 'POST')
      return finish(98, 405)
    }
    if (!/^application\/json\s*(?:;\s*charset\s*=\s*(?:utf-8|"utf-8")\s*)?$/i.test(req.headers['content-type'] ?? '') ||
        (req.headers['content-encoding'] ?? 'identity') !== 'identity') return finish(98, 415)
    if (Number(req.headers['content-length']) > BODY_LIMIT) return finish(98, 413)
    req.on('data', chunk => {
      if (res.writableEnded || res.destroyed) return
      read += chunk.length
      if (read > BODY_LIMIT) return finish(98, 413)
      chunks.push(chunk)
    })
    req.on('end', () => {
      if (res.writableEnded || res.destroyed) return
      let body
      try {
        body = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(Buffer.concat(chunks)))
      } catch { return finish(98) }
      try {
        const result = checkEvent(body, appId, key, dedicatedKey)
        finish(performance.now() - started >= RESPONSE_MS ? 2 : result)
      } catch { finish(94) }
    })
  })
}

if (import.meta.main) {
  const fail = () => {
    console.error('回调服务启动失败，请核对游戏 APP ID、游戏公钥文件及监听端口。')
    process.exitCode = 1
  }
  try {
    const port = Number(process.env.PORT ?? '8787')
    if (!Number.isInteger(port) || port < 1 || port > 65535) throw new Error('Invalid port')
    const server = createCallbackServer()
    server.on('error', fail)
    server.listen(port, '127.0.0.1', () => console.log('本地回调服务已启动，端口 ' + port))
  } catch { fail() }
}
