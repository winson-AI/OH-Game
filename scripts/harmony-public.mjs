// Run from a Git checkout with npm ci, DevEco Studio, zip and unzip installed.
// A fresh project never sees the developer's signing files or local game IDs.
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { copyFileSync, existsSync, lstatSync, mkdirSync, mkdtempSync, readFileSync,
  readdirSync, renameSync, rmSync, symlinkSync, writeFileSync } from 'node:fs'
import { homedir, tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import JSON5 from 'json5'

const root = fileURLToPath(new URL('../', import.meta.url))
const version = JSON.parse(readFileSync(join(root, 'package.json'))).version
assert.match(version, /^\d+\.\d+\.\d+$/)
const name = 'OH-Game-' + version + '-HarmonyOS-'
const bundle = 'com.yunque.battle.community'
const workspace = mkdtempSync(join(tmpdir(), 'oh-game-community-'))
const source = join(workspace, 'source')
const project = join(source, 'harmony')
const output = join(root, 'release/github')
const read = path => JSON5.parse(readFileSync(path, 'utf8'))
const write = (path, value) => writeFileSync(path, JSON.stringify(value, null, 2) + '\n')

const instructions = `# 云阙战纪 · OH-Game ${version}

## 中文

这是预置全部游戏资源的鸿蒙社区调试工程，支持手机、平板和鸿蒙电脑。无需 npm 或本地服务器。

1. 解压后，用 DevEco Studio 打开包含本文件的 harmony 目录。请安装 HarmonyOS 6.0.1 SDK（API 21）。
2. 选择 **debug** 和 **entry**。模拟器可直接运行。
3. 真机请连接并允许调试。在 **File → Project Structure → Project → Signing Configs** 为 default 启用自动签名，登录自己的华为开发者账号。若包名冲突，请在 AppScope/app.json5 中改成自己可签名的唯一包名。
4. 选择目标设备并点击 Run。保留空的 app_id 和 client_id。点击「开始游戏」即可进入离线模式。

社区版包名为 \`${bundle}\`，存档与应用市场版分开。签名后请勿分享本机配置、证书或密钥。

## English

This community debug project includes the game and its assets for HarmonyOS phones, tablets and PCs. No npm or local server is required.

1. Extract the archive and open the harmony folder containing this file in DevEco Studio. Install the HarmonyOS 6.0.1 SDK (API 21).
2. Select **debug** and **entry**. You can run directly on an emulator.
3. For a physical device, connect it and allow debugging. Under **File → Project Structure → Project → Signing Configs**, enable automatic signing for default and sign in with your Huawei developer account. If the bundle name is taken, set your own unique name in AppScope/app.json5.
4. Select the device and press Run. Leave app_id and client_id empty. Tap **开始游戏** (Start game) for offline play. The game interface is in Chinese.

The community bundle \`${bundle}\` stores its data separately from the store build. Keep local signing settings, certificates and keys private.
`

function checkIds(module) {
  assert.deepEqual(module.metadata, [
    {name: 'client_id', value: ''}, {name: 'app_id', value: ''},
  ])
}

function stage() {
  // Copy the tracked sources only. In particular, never recurse into the local
  // HarmonyOS project, which can contain private keys and previous builds.
  const files = execFileSync('git', ['ls-files', '-z', '--', 'src', 'public', 'index.html', 'tsconfig.json',
    'scripts/harmony.mjs', 'scripts/hap.mjs', 'scripts/signing.mjs', 'harmony/.gitignore',
    'harmony/AppScope', 'harmony/hvigor', 'harmony/hvigorfile.ts', 'harmony/oh-package.json5',
    'harmony/*.example.json5', 'harmony/entry/build-profile.json5', 'harmony/entry/hvigorfile.ts',
    'harmony/entry/oh-package.json5', 'harmony/entry/src/main/ets', 'harmony/entry/src/main/resources/base',
  ], {cwd: root, encoding: 'utf8'}).split('\0').filter(Boolean)
  for (const file of files) {
    assert(!/\.(p12|pfx|p7b|key|pem|cer|csr|jks|keystore)$/i.test(file), 'Unexpected signing file')
    const from = join(root, file)
    assert(lstatSync(from).isFile(), 'Expected regular source files')
    mkdirSync(dirname(join(source, file)), {recursive: true})
    copyFileSync(from, join(source, file))
  }
  symlinkSync(join(root, 'node_modules'), join(source, 'node_modules'), 'junction')
  const appFile = join(project, 'AppScope/app.json5')
  const config = read(appFile)
  assert.equal(config.app.versionName, version)
  config.app.bundleName = bundle
  write(appFile, config)
  const entryFile = join(project, 'entry/oh-package.json5')
  write(entryFile, {...read(entryFile), version})
  const strings = join(project, 'AppScope/resources/base/element/string.json')
  write(strings, {string:[{name:'app_name', value:'云阙战纪·社区版'}]})
  writeFileSync(join(project, 'README.md'), instructions)
  execFileSync(process.execPath, ['scripts/harmony.mjs'], {cwd:source, stdio:'inherit'})
  assert.deepEqual(read(join(project, 'build-profile.json5')).app.signingConfigs, [])
  checkIds(read(join(project, 'entry/src/main/module.json5')).module)
  return config.app
}

function audit(path) {
  const contents = execFileSync('unzip', ['-p', path], {maxBuffer:64*1024*1024})
  for (const fragment of [homedir(), workspace, '/Users/', '/home/', 'BEGIN PRIVATE KEY',
    'BEGIN ENCRYPTED PRIVATE KEY', 'storePassword', 'keyPassword', 'device-ids']) {
    assert(!contents.includes(fragment), 'Found a local path or signing data in an artifact')
  }
}

try {
  const app = stage()
  const zip = join(workspace, name + 'DevEco.zip')
  execFileSync('zip', ['-q', '-X', '-r', zip, 'harmony'], {cwd:source})
  audit(zip)

  // Build the exact project a user receives. It contains no node_modules and
  // already has GameFiles.ets and the offline game, even on a clean checkout.
  const original = join(workspace, 'original')
  renameSync(project, original)
  execFileSync('unzip', ['-q', zip, '-d', source])
  execFileSync(process.execPath, ['scripts/hap.mjs'], {cwd:source, stdio:'inherit'})
  const built = join(project, 'entry/build/default/outputs/default')
  assert(!existsSync(join(built, 'entry-default-signed.hap')), 'Unexpected signed HAP')
  const hap = join(built, 'entry-default-unsigned.hap')
  audit(hap)
  const member = path => execFileSync('unzip', ['-p', hap, path], {maxBuffer:16*1024*1024})
  const manifest = JSON.parse(member('module.json'))
  assert.equal(manifest.app.bundleName, bundle)
  assert.equal(manifest.app.versionName, version)
  assert.equal(manifest.app.versionCode, app.versionCode)
  assert.equal(manifest.app.buildMode, 'debug')
  assert.equal(manifest.app.debug, true)
  checkIds(manifest.module)
  const assets = join(original, 'entry/src/main/resources/rawfile/game')
  const entries = readdirSync(assets, {recursive:true, withFileTypes:true}).filter(f => f.isFile())
  for (const file of entries) {
    const path = join(file.parentPath, file.name)
    const relative = path.slice(assets.length+1).replaceAll('\\', '/')
    assert(member('resources/rawfile/game/' + relative).equals(readFileSync(path)), 'Mismatch in ' + relative)
  }
  mkdirSync(output, {recursive:true})
  copyFileSync(zip, join(output, name + 'DevEco.zip'))
  copyFileSync(hap, join(output, name + 'emulator.hap'))
  console.log('Verified community project, emulator HAP and %d offline assets in %s', entries.length, output)
} finally {
  rmSync(workspace, {recursive:true, force:true})
}
