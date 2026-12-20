import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { targets } from '../scripts/device.mjs'
import { preparePc, pcConnected } from '../scripts/pc-emulator.mjs'

const image = { apiVersion:'21', path:'system-image,HarmonyOS-6.0.1,pc_all_arm',
  platformVersion:'6.0.1', version:'6.0.0.112', guestVersion:'HarmonyOS 6.0.0.112(SP3)' }
const templates = [{ api:21,deviceType:'pc_all',children:[
  { deviceType:'2in1_foldable', resolutionWidth:3296 },
  { deviceType:'2in1', resolutionWidth:3120, resolutionHeight:2080, density:304, procNumber:4,
    physicalHeight:200, physicalWidth:300, diagonalSize:14.2, memoryRamSize:4096, datadiskSize:6144 }
]}]

test('only the dedicated connected TCP loopback is eligible for the PC launcher', () => {
  const devices = targets('phone USB Connected\n127.0.0.1:15321 TCP Offline\n127.0.0.1:15322 TCP Connected')
  assert.equal(pcConnected(devices), false)
  assert.equal(pcConnected(targets('127.0.0.1:15321 USB Connected')), false)
  assert.equal(pcConnected(targets('127.0.0.1:15321 TCP Connected')), true)
})

test('PC uses the API 21 2in1 template and preserves a pre-existing instance', t => {
  const root = mkdtempSync(join(tmpdir(),'pc lab '))
  t.after(() => rmSync(root, {recursive:true,force:true}))
  assert.throws(() => preparePc(root, {...image,path:'phone'}, templates), /电脑镜像/)
  assert.throws(() => preparePc(root, image, []), /模板/)
  preparePc(root, image, templates)
  const config = join(root,'YunQuePC','config.ini')
  const first = readFileSync(config,'utf8')
  assert.ok(first.includes('hw.lcd.width=3120\n'))
  assert.ok(first.includes('hw.lcd.density=304\n'))
  assert.ok(first.includes('image.sysdir.1=system-image/HarmonyOS-6.0.1/pc_all_arm/\n'))
  assert.ok(!first.includes('undefined'))
  preparePc(root, image, templates)
  assert.equal(readFileSync(config,'utf8'),first)
  writeFileSync(config,'deviceType=phone\n')
  assert.throws(() => preparePc(root, image, templates), /保留原文件/)
  assert.equal(readFileSync(config,'utf8'),'deviceType=phone\n')
})
