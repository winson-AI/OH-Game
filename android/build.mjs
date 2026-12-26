// Build and sign the standalone universal APK with the JDK and Android SDK.
import { execFileSync } from 'node:child_process'
import { randomBytes } from 'node:crypto'
import { chmodSync, copyFileSync, cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync,
  readdirSync, rmSync, writeFileSync } from 'node:fs'
import { homedir, tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { build } from 'vite'

const root = fileURLToPath(new URL('../', import.meta.url))
const android = join(root, 'android')
const manifest = join(android, 'AndroidManifest.xml')
const xml = readFileSync(manifest, 'utf8')
const version = xml.match(/android:versionName="([\d.]+)"/)[1]
const minSdk = xml.match(/android:minSdkVersion="(\d+)"/)[1]
if (version !== JSON.parse(readFileSync(join(root, 'package.json'), 'utf8')).version) {
  throw new Error('Match the Android versionName to package.json and increment versionCode.')
}
const sdk = process.env.ANDROID_HOME || process.env.ANDROID_SDK_ROOT
if (!sdk) throw new Error('Set ANDROID_HOME to the Android SDK directory.')
const platform = resolve(sdk, 'platforms/android-36/android.jar')
const tool = name => resolve(sdk, 'build-tools/36.0.0', name)
if (!existsSync(platform) || !existsSync(tool('apksigner'))) {
  throw new Error('Install Android SDK Platform 36 and Build Tools 36.0.0.')
}
const run = (command, ...args) => execFileSync(command, args, {cwd:root, stdio:'inherit'})

// Never silently create a replacement identity. APK updates must use the same key.
const identity = join(homedir(), '.config/oh-game/android-release')
const store = join(identity, 'signing.p12')
const password = join(identity, 'signing.pass')
const alias = 'oh-game'
if (process.argv.includes('--init-key')) {
  mkdirSync(join(identity, '..'), {recursive:true, mode:0o700})
  mkdirSync(identity, {mode:0o700})
  writeFileSync(password, randomBytes(32).toString('hex') + '\n', {mode:0o600, flag:'wx'})
  const mask = process.umask(0o077)
  try {
    run('keytool', '-genkeypair', '-storetype', 'PKCS12', '-keystore', store, '-alias', alias,
      '-storepass:file', password, '-keyalg', 'RSA', '-keysize', '3072', '-validity', '10000',
      '-dname', 'CN=OH-Game Android')
    chmodSync(store, 0o600)
  } finally {
    process.umask(mask)
  }
}
if (!existsSync(store) || !existsSync(password)) {
  throw new Error('Restore your Android signing identity, or use --init-key only for a new distribution.')
}

const stage = mkdtempSync(join(tmpdir(), 'oh-game-apk-'))
const file = name => join(stage, name)
try {
  // This mode enables the shared native Back and orientation events.
  await build({root, mode:'harmony', build:{outDir:file('assets'), emptyOutDir:true}})
  cpSync(join(android, 'res'), file('res'), {recursive:true})
  mkdirSync(file('res/drawable-nodpi'))
  for (const layer of ['crest_background.png', 'crest_foreground.png']) {
    copyFileSync(join(root, 'harmony/AppScope/resources/base/media', layer), file('res/drawable-nodpi/' + layer))
  }
  run(tool('aapt2'), 'compile', '--dir', file('res'), '-o', file('resources.zip'))
  run(tool('aapt2'), 'link', '-I', platform, '--manifest', manifest, '-A', file('assets'),
    '-o', file('base.apk'), file('resources.zip'))

  mkdirSync(file('classes'))
  mkdirSync(file('dex'))
  run('javac', '--release', '8', '-encoding', 'UTF-8', '-classpath', platform,
    '-d', file('classes'), join(android, 'src/com/yunque/battle/MainActivity.java'))
  const classes = readdirSync(file('classes'), {recursive:true})
    .filter(path => path.endsWith('.class')).map(path => join(file('classes'), path))
  run(tool('d8'), '--release', '--min-api', minSdk, '--lib', platform, '--output', file('dex'), ...classes)
  run('jar', 'uf', file('base.apk'), '-C', file('dex'), 'classes.dex')
  run(tool('zipalign'), '-f', '4', file('base.apk'), file('aligned.apk'))
  run(tool('apksigner'), 'sign', '--ks', store, '--ks-key-alias', alias, '--ks-pass', 'file:' + password,
    '--v4-signing-enabled', 'false', '--out', file('signed.apk'), file('aligned.apk'))
  run(tool('apksigner'), 'verify', '--verbose', '--print-certs', file('signed.apk'))
  run(tool('zipalign'), '-c', '4', file('signed.apk'))
  const output = process.env.OH_GAME_ANDROID_OUTPUT || join(root, 'release/github', 'OH-Game-' + version + '-android.apk')
  mkdirSync(dirname(output), {recursive:true})
  const apk = output
  copyFileSync(file('signed.apk'), apk)
  console.log('Verified APK written to', apk)
} finally {
  rmSync(stage, {recursive:true, force:true})
}
