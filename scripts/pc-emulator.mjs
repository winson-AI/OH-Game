import { execFileSync, spawn, spawnSync } from 'node:child_process'
import { randomUUID } from 'node:crypto'
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { homedir } from 'node:os'
import { join } from 'node:path'
import { setTimeout as wait } from 'node:timers/promises'
import { fileURLToPath } from 'node:url'
import { hdc, install, targets } from './device.mjs'
import { deviceProfile } from './signing.mjs'

const home = homedir()
const studio = process.env.DEVECO_HOME || process.env.DevECO_DIR || '/Applications/DevEco-Studio.app/Contents'
const emulator = join(studio, 'tools/emulator')
const images = join(home, 'Library/Huawei/Sdk')
const image = 'system-image/HarmonyOS-6.0.1/pc_all_arm'
const root = join(home, '.Huawei/Emulator/YunQueLab')
const name = 'YunQuePC'
const instance = join(root, name)
const port = '15321'
const target = '127.0.0.1:' + port
const json = path => JSON.parse(readFileSync(path, 'utf8'))

// Keep game data and snapshots out of Device Manager's existing instances.
export function preparePc(directory, pkg, templates) {
  const panel = templates.find(t => t.api === 21 && t.deviceType === 'pc_all')
    ?.children.find(c => c.deviceType === '2in1')
  if (!panel || pkg.path !== image.replaceAll('/', ',') || Number(pkg.apiVersion) !== 21) {
    throw new Error('需要 HarmonyOS 6.0.1 API 21 电脑镜像和 2in1 模板。')
  }
  const dir = join(directory, name)
  const ini = dir + '.ini'
  const config = join(dir, 'config.ini')
  if (existsSync(dir) || existsSync(ini)) {
    if (!existsSync(ini) || !existsSync(config) ||
        !readFileSync(ini, 'utf8').split(/\r?\n/).includes('path=' + dir) ||
        !readFileSync(config, 'utf8').split(/\r?\n/).includes('deviceType=2in1')) {
      throw new Error('同名实例的路径或类型不匹配，已保留原文件。')
    }
    return
  }
  const settings = {
    name, 'hw.lcd.density':panel.density, 'hw.lcd.height':panel.resolutionHeight,
    'hw.lcd.width':panel.resolutionWidth, 'hw.cpu.ncore':panel.procNumber,
    'hw.phy.height':panel.physicalHeight, 'hw.phy.width':panel.physicalWidth,
    diagonalSize:panel.diagonalSize, 'hw.ramSize':panel.memoryRamSize,
    deviceType:panel.deviceType, uuid:randomUUID(), hmApiVersion:pkg.apiVersion, hmAbi:'arm',
    hmVersion:pkg.version, 'hw.cpu.arch':'arm64', 'hw.apiName':pkg.platformVersion,
    'image.sysdir.1':image + '/', 'hvd.path':dir, 'disk.dataPartition.size':panel.datadiskSize + 'M',
    hmShowVersion:'HarmonyOS 6.0.1(21)', harmonyOSVersion:'HarmonyOS-6.0.1',
    'harmonyos.sdk.path':join(studio, 'sdk'),
    'harmonyos.config.path':join(home, 'Library/Application Support/Huawei/DevEcoStudio6.0'),
    'harmonyos.log.path':join(home, 'Library/Logs/Huawei/DevEcoStudio6.0'),
    'guest.version':pkg.guestVersion, devModel:'PCEMU-FD00', model:'MateBook Pro',
    isDefault:true, isCustomize:false, isPublic:true, vendorCountry:'CN', 'hw.hdc.port':'notset',
  }
  mkdirSync(directory, {recursive:true, mode:0o700})
  mkdirSync(dir, {mode:0o700})
  const options = {flag:'wx', mode:0o600}
  writeFileSync(config, Object.entries(settings).map(([k,v]) => k + '=' + v + '\n').join(''), options)
  writeFileSync(ini, 'hvd.ini.encoding=UTF-8\npath=' + dir + '\n', options)
}

export function pcConnected(devices) {
  return devices.some(d => d.key === target && d.transport === 'TCP' && d.state === 'Connected')
}

const launchArgs = ['-hvd',name,'-path',root,'-imageRoot',images,'-hdcport',port]

// An arbitrary emulator may already be using this port. Check the listener
// before connecting, including when HDC remembers a previously used target.
function ourListener() {
  const result = spawnSync('/usr/sbin/lsof', ['-nP','-t','-iTCP:' + port,'-sTCP:LISTEN'], {encoding:'utf8'})
  if (result.status === 1 && !result.stderr) return false
  const pid = result.stdout?.trim()
  if (result.status === 0 && /^\d+$/.test(pid)) {
    const command = execFileSync('ps',['-ww','-p',pid,'-o','args='],{encoding:'utf8'}).trim()
    if (command === [join(emulator,'Emulator'), ...launchArgs].join(' ')) return true
  }
  throw new Error('无法确认端口 ' + port + ' 属于 YunQuePC，未连接或安装。')
}

async function main(args) {
  if (args.length && (args.length !== 1 || args[0] !== '--install')) {
    throw new Error('用法为 npm run harmony:pc [-- --install]')
  }
  if (process.platform !== 'darwin' || process.arch !== 'arm64') {
    throw new Error('此启动脚本适用于 Apple Silicon 上的 DevEco Studio 6.0。')
  }
  const metadata = join(images, image, 'sdk-pkg.json')
  if (!existsSync(metadata) || !existsSync(join(emulator, 'Emulator'))) {
    throw new Error('请在 DevEco Studio 安装 Emulator 和 HarmonyOS 6.0.1 API 21 的 PC 镜像。')
  }
  while (execFileSync('sysctl', ['-n','kern.memorystatus_vm_pressure_level'], {encoding:'utf8'}).trim() !== '1') {
    console.log('等待系统内存压力恢复正常…')
    await wait(10000)
  }
  preparePc(root, json(metadata).data, json(join(emulator, 'emulator.json')))
  const online = () => pcConnected(targets(hdc(['list', 'targets', '-v'])))
  const shell = (...args) => hdc(['-t',target,'shell',...args])
  if (!ourListener()) {
    console.log('启动 DevEco 电脑模拟器，等待 HarmonyOS 桌面就绪…')
    const child = spawn(join(emulator, 'Emulator'), launchArgs,
      {cwd:emulator, detached:true, stdio:'ignore'})
    let failed = false
    child.once('error', () => { failed = true })
    child.unref()
    for (let i=0; i<120 && !ourListener(); i++) {
      if (failed || child.exitCode !== null || child.signalCode) throw new Error('模拟器启动失败，请检查 ' + instance + '/Emulator.log')
      await wait(1000)
    }
  }
  for (let i=0; i<30 && ourListener() && !online(); i++) {
    hdc(['tconn',target])
    await wait(1500)
  }
  if (!ourListener() || !online() || shell('param','get','const.product.devicetype') !== '2in1') {
    throw new Error('指定回环端口未检测到在线鸿蒙电脑，未安装游戏。')
  }
  for (let i=0; shell('param','get','bootevent.boot.completed') !== 'true'; i++) {
    if (i===90) throw new Error('电脑模拟器尚未完成启动，请稍后重试。')
    await wait(1000)
  }
  if (args.length || !shell('bm','dump','-n','com.yunque.battle').startsWith('com.yunque.battle:')) {
    const profile = deviceProfile(fileURLToPath(new URL('../harmony/',import.meta.url)))
    install(target, profile)
    console.log('已验证并安装签名 HAP。')
  } else if (!/start ability successfully/i.test(shell('aa','start','-a','EntryAbility','-b','com.yunque.battle'))) {
    throw new Error('游戏没有启动，请检查模拟器上的安装状态。')
  }
  console.log('已在鸿蒙电脑模拟器启动云阙战纪。')
}

if (import.meta.main) main(process.argv.slice(2)).catch(error => {
  console.error(error.code ? '启动失败，请检查本机 DevEco、签名包和模拟器目录。' : error.message)
  process.exitCode = 1
})
