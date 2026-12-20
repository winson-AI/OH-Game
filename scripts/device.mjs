import { spawnSync } from 'node:child_process'
import { existsSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { deviceProfile, verifySignedHap } from './signing.mjs'

const cwd = fileURLToPath(new URL('../harmony/', import.meta.url))
const studio = process.env.DEVECO_HOME || process.env.DevECO_DIR || '/Applications/DevEco-Studio.app/Contents'
const sdk = process.env.DEVECO_SDK_HOME || join(studio, 'sdk')
const tool = process.platform === 'win32' ? 'hdc.exe' : 'hdc'
const bundled = join(sdk, 'default/openharmony/toolchains', tool)
const signed = join(cwd, 'entry/build/default/outputs/default/entry-default-signed.hap')

// HDC may return zero even when a device-side operation fails. Its raw output
// can include device identifiers, local paths and application metadata.
export function hdc(args) {
  const result = spawnSync(existsSync(bundled) ? bundled : tool, args, {
    encoding:'utf8', timeout:args.includes('install') ? 120000 : 15000,
  })
  if (result.error?.code === 'ENOENT') throw new Error('找不到 HDC，请检查 DevEco SDK 或 PATH。')
  if (result.status !== 0) throw new Error('HDC 命令未完成，请检查调试连接和设备授权。')
  return (result.stdout + '\n' + result.stderr).trim()
}

export function targets(output) {
  if (output.trim() === '[Empty]') return []
  const list = []
  for (const line of output.trim().split(/\r?\n/)) {
    if (!line.trim() || /^\[Info\]/i.test(line)) continue
    const [key, transport, state] = line.trim().split(/\s+/)
    if (!/^(Connected|Offline|Unauthorized|Ready|Unknown)$/.test(state)) {
      throw new Error('无法确认设备列表，请检查 hdc list targets -v。')
    }
    list.push({ key, transport, state })
  }
  return list
}

export function selectTarget(devices, selected) {
  const online = devices.filter(d => d.state === 'Connected')
  if (selected) {
    const device = online.find(d => d.key === selected)
    if (!device) throw new Error('指定的设备未连接或尚未授权。')
    return device.key
  }
  if (!online.length) throw new Error('没有在线设备，请连接并允许调试。')
  if (online.length !== 1) throw new Error('多台设备在线，请使用 --target 指定一台。')
  return online[0].key
}

export function install(key, profile, run = hdc, verify = verifySignedHap) {
  if (!profile) throw new Error('缺少调试签名配置。')
  verify(signed, profile, studio, sdk)
  const result = run(['-t', key, 'install', '-r', signed])
  if (!/\binstall bundle successfully\b/i.test(result) || /\[fail\]|\bfailed\b/i.test(result)) {
    throw new Error('覆盖安装未成功，请检查设备授权、调试 Profile、签名和版本。未执行卸载。')
  }
  const start = run(['-t', key, 'shell', 'aa', 'start', '-a', 'EntryAbility', '-b', 'com.yunque.battle'])
  if (!/\bstart ability successfully\b/i.test(start) || /\[fail\]|\bfailed\b/i.test(start)) {
    throw new Error('已覆盖安装，但未确认 EntryAbility 启动成功。')
  }
}

function main(args) {
  if (args.length && (args[0] !== '--install' ||
      !(args.length === 1 || (args.length === 3 && args[1] === '--target' && args[2])))) {
    throw new Error('用法为 node scripts/device.mjs [--install [--target TARGET]]')
  }
  let profile
  try {
    profile = deviceProfile(cwd)
    console.log('DevEco 已选择本地签名配置，证书、密钥库与 Profile 文件存在。')
  } catch {
    console.log('DevEco 调试签名配置或本地材料不完整，请检查 Signing Configs。')
  }
  console.log(existsSync(signed) ? '签名包路径存在，安装前将验签。' : '尚无 entry-default-signed.hap。')
  const devices = targets(hdc(['list', 'targets', '-v']))
  const count = state => devices.filter(d => d.state === state).length
  console.log(`HDC 在线 ${count('Connected')}，离线 ${count('Offline')}，待授权 ${count('Unauthorized')}，未就绪 ${count('Ready') + count('Unknown')}。`)
  if (!args.length) {
    if (profile && existsSync(signed)) {
      const {deviceCount,expires}=verifySignedHap(signed,profile,studio,sdk)
      console.log(`SDK 验签通过。调试 Profile 列出 ${deviceCount} 个设备标识，有效期至 ${expires.toISOString()}。`)
    }
    for (const d of devices.filter(d => d.state === 'Connected')) {
      const type = hdc(['-t',d.key,'shell','param','get','const.product.devicetype'])
      const label = ['phone','tablet','2in1','default','tv','wearable'].includes(type) ? type : '未知设备类型'
      const link = /^127\.|^localhost:|^\[::1\]:/.test(d.key) ? '本地回环' :
        ['USB','TCP'].includes(d.transport) ? d.transport : '其他连接'
      console.log(`${link} · ${label}`)
    }
    return
  }
  const key = selectTarget(devices, args[2])
  if (!existsSync(signed)) throw new Error('请先执行 npm run harmony:device 生成签名包。')
  install(key, profile)
  console.log('签名 HAP 覆盖安装成功，EntryAbility 已启动。')
}

if (import.meta.main) {
  try {
    main(process.argv.slice(2))
  } catch (error) {
    console.error(error.code ? '本地文件或命令不可用，请检查 SDK 和签名配置。' : error.message)
    process.exitCode = 1
  }
}
