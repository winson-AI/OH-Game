import { spawnSync } from 'node:child_process'
import { existsSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { deviceProfile, verifySignedHap } from './signing.mjs'

const env = { ...process.env }
const cwd = fileURLToPath(new URL('../harmony/', import.meta.url))
const device = process.argv.includes('--device')
const signed = join(cwd, 'entry/build/default/outputs/default/entry-default-signed.hap')
const previous = statSync(signed, {throwIfNoEntry:false})?.mtimeMs
let profile
if (device) {
  try {
    profile = deviceProfile(cwd)
  } catch (error) {
    console.error(error.message)
    process.exit(1)
  }
}
const studio = env.DEVECO_HOME || env.DevECO_DIR || '/Applications/DevEco-Studio.app/Contents'
const windows = process.platform === 'win32'
const tool = windows ? 'hvigorw.bat' : 'hvigorw'
const bundled = join(studio, 'tools', 'hvigor', 'bin', tool)
if (existsSync(bundled)) {
  env.DEVECO_SDK_HOME ||= join(studio, 'sdk')
  env.NODE_HOME = join(studio, 'tools', 'node')
}
const result = spawnSync(existsSync(bundled) ? bundled : tool,
  ['--mode','module','-p','module=entry@default','-p','product=default','-p','buildMode=debug','assembleHap','--no-daemon',
    ...(device ? ['--no-incremental'] : [])], {
    cwd, env, stdio:'inherit', shell:windows,
  })
if (result.error) throw result.error
process.exitCode = result.status ?? 1
if (device && result.status === 0) {
  try {
    if (!existsSync(signed) || statSync(signed).mtimeMs === previous) {
      throw new Error('本次构建没有生成新的签名 HAP。请检查 default 产品的签名配置。')
    }
    verifySignedHap(signed, profile, studio, env.DEVECO_SDK_HOME)
    console.log('HAP 验签通过，内嵌 Profile 与本地配置一致。请在 Profile 覆盖的设备上安装。')
    console.log(signed)
  } catch (error) {
    console.error(error.message)
    process.exitCode = 1
  }
}
