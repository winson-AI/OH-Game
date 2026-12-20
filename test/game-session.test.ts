import assert from 'node:assert/strict'
import { test } from 'node:test'
import { GameSession, gameMode, type GameServices } from '../harmony/entry/src/main/ets/GameSession.ts'

const site = 'https://p-first.yunq.invalid/'
const other = 'https://p-second.yunq.invalid/'

function fixture(overrides: Partial<GameServices> = {}) {
  const calls: string[] = []
  const views: { site: string, message: string, retry: boolean }[] = []
  let changed: () => void = () => assert.fail('No listener')
  const service: GameServices = {
    async init() { calls.push('init') },
    listen(cb) { calls.push('listen'); changed = cb },
    unlisten() { calls.push('off') },
    async login(switching) { calls.push(switching ? 'switch' : 'login'); return switching ? other : site },
    async verify() { calls.push('verify') },
    ...overrides,
  }
  const session = new GameSession(service, (site, message, retry) => views.push({ site, message, retry }))
  return { session, calls, views, changed: () => changed(), service, latest: () => views.at(-1)! }
}

test('only a debug build with both metadata values empty may start offline', () => {
  assert.equal(gameMode(true, '', ''), 'offline')
  assert.equal(gameMode(false, '', ''), 'unconfigured')
  for (const debug of [true, false]) {
    for (const bad of ['', '0', '01', 'NaN', ' 1', '2.2', '1e3', '-1', '123\n']) {
      assert.equal(gameMode(debug, '2', bad), 'unconfigured')
      assert.equal(gameMode(debug, bad, '1'), 'unconfigured')
    }
    assert.equal(gameMode(debug, '1', '2'), 'huawei')
  }
})

test('concurrent retries do not open another dialog or show the game before verification', async () => {
  const wait = Promise.withResolvers<void>()
  const f = fixture({ verify: () => { f.calls.push('verify'); return wait.promise } })
  const pending = f.session.start()
  await Promise.all([f.session.start(), f.session.start()])
  assert.deepEqual(f.calls, ['init', 'listen', 'login', 'verify'])
  assert.ok(f.views.every(v => !v.site))
  wait.resolve()
  await pending
  await f.session.start()
  assert.deepEqual(f.latest(), { site, message: '', retry: false })
  assert.equal(f.calls.length, 4)
})

test('a failed init can be retried without showing the native error or opening the game', async () => {
  let attempts = 0
  const f = fixture({ async init() { if (!attempts++) throw { code: 1002000002, message: 'private' } } })
  await f.session.start()
  assert.ok(f.latest().retry && !f.latest().site)
  assert.match(f.latest().message, /网络/)
  assert.ok(!JSON.stringify(f.views).includes('private'))
  await f.session.start()
  assert.equal(f.latest().site, site)
  assert.equal(attempts, 2)
})

for (const stage of ['login', 'verify'] as const) {
  test('privacy refusal at ' + stage + ' reinitializes only on retry and keeps one listener', async () => {
    const f = fixture()
    const {login, verify} = f.service
    f.service[stage] = async () => {
      f.calls.push(stage)
      throw { code: 1002000011 }
    }
    await f.session.start()
    const first = ['init', 'listen', 'login']
    if (stage === 'verify') first.push('verify')
    assert.deepEqual(f.calls, first)
    assert.ok(f.latest().retry && f.views.every(v => !v.site))
    assert.match(f.latest().message, /隐私声明/)
    f.service.login = login
    f.service.verify = verify
    await Promise.all([f.session.start(), f.session.start()])
    assert.deepEqual(f.calls, [...first, 'init', 'login', 'verify'])
    assert.equal(f.latest().site, site)
    f.session.dispose()
    assert.equal(f.calls.at(-1), 'off')
  })
}

test('switching accounts or closing the window invalidates pending privacy reinitialization', async () => {
  for (const close of [false, true]) {
    const wait = Promise.withResolvers<void>()
    const f = fixture()
    const verify = f.service.verify
    f.service.verify = async () => { throw { code: 1002000011 } }
    await f.session.start()
    f.service.verify = verify
    const init = f.service.init
    f.service.init = () => { f.calls.push('pending'); return wait.promise }
    const pending = f.session.start()
    f.service.init = init
    f.changed()
    f.changed()
    if (close) f.session.dispose()
    wait.resolve()
    await pending
    const first = ['init', 'listen', 'login', 'pending']
    assert.deepEqual(f.calls, [...first, ...(close ? ['off'] : ['init', 'switch', 'verify'])])
    assert.deepEqual(f.views.map(v => v.site).filter(Boolean), close ? [] : [other])
  }
})

test('unknown accounts and cancelled dialogs never reach the verification or the game', async () => {
  const f = fixture({ async login() { return '' } })
  await f.session.start()
  f.service.login = async () => { throw { code: 1002000020 } }
  await f.session.start()
  assert.deepEqual(f.calls, ['init', 'listen'])
  assert.ok(f.views.every(v => !v.site))
  assert.ok(f.latest().retry)
  assert.match(f.latest().message, /取消/)
})

test('a restriction blocks even programmatic retry, account changes require a new verification', async () => {
  for (const code of [1002000006, 1002000008]) {
    let attempts = 0
    const f = fixture({ async verify() { if (!attempts++) throw { code } } })
    await f.session.start()
    await f.session.start()
    assert.ok(!f.latest().retry && f.views.every(v => !v.site))
    assert.equal(attempts, 1)
    f.changed()
    await new Promise(resolve => setImmediate(resolve))
    assert.equal(attempts, 2)
    assert.equal(f.latest().site, other)
  }
})

test('an unsupported automatic selection offers the account dialog only on manual retry', async () => {
  for (const reason of ['unrecognized', 'unsupported']) {
    const f = fixture({
      async login(showDialog) {
        f.calls.push(showDialog ? 'switch' : 'login')
        if (showDialog) return other
        if (reason === 'unsupported') throw { code: 1002000009 }
        return ''
      }
    })
    await f.session.start()
    assert.ok(f.latest().retry && !f.latest().site)
    assert.deepEqual(f.calls, ['init', 'listen', 'login'])
    await f.session.start()
    assert.deepEqual(f.calls, ['init', 'listen', 'login', 'switch', 'verify'])
    assert.equal(f.latest().site, other)
  }
})

test('an invalidated player at verification is never displayed and retry must verify the new account', async () => {
  let attempts = 0
  const f = fixture({ async verify() {
    f.calls.push('verify')
    if (!attempts++) throw { code: 1002000015 }
  } })
  await f.session.start()
  assert.ok(f.latest().retry && !f.latest().site)
  await f.session.start()
  assert.deepEqual(f.calls, ['init', 'listen', 'login', 'verify', 'switch', 'verify'])
  assert.deepEqual(f.views.map(v => v.site).filter(Boolean), [other])
})

test('stale verification cannot open the old account after two switch events', async () => {
  const wait = Promise.withResolvers<void>()
  const f = fixture({ verify: () => wait.promise })
  const pending = f.session.start()
  await new Promise(resolve => setImmediate(resolve))
  assert.deepEqual(f.calls, ['init', 'listen', 'login'])
  f.changed()
  f.changed()
  wait.resolve()
  await pending
  assert.deepEqual(f.calls, ['init', 'listen', 'login', 'switch'])
  assert.deepEqual(f.views.map(v => v.site).filter(Boolean), [other])
  f.changed()
  assert.equal(f.latest().site, '')
  f.session.dispose()
})

test('closing a window during init or verification invalidates every pending callback', async () => {
  for (const stage of ['init', 'verify']) {
    const wait = Promise.withResolvers<void>()
    const f = fixture({ [stage]: () => wait.promise })
    const pending = f.session.start()
    await new Promise(resolve => setImmediate(resolve))
    f.session.dispose()
    f.session.dispose()
    if (stage === 'verify') f.changed()
    wait.resolve()
    await pending
    await f.session.start()
    assert.ok(f.views.every(v => !v.site))
    assert.deepEqual(f.calls, stage === 'init' ? [] : ['init', 'listen', 'login', 'off'])
  }
})
