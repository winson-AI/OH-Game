import test from 'node:test'
import assert from 'node:assert/strict'
import { basename } from 'node:path'
import { targets, selectTarget, install } from '../scripts/device.mjs'

test('only an explicitly selected connected target or a single online target may receive a HAP', ()=>{
  const devices=targets('local\tTCP\tOffline\tlocalhost\r\nunauth USB Unauthorized\r\nwaiting USB Ready\n')
  assert.throws(()=>selectTarget(devices),/没有在线/)
  assert.throws(()=>selectTarget(targets('[Empty]\r\n')),/没有在线/)
  devices.push(...targets('phone USB Connected localhost hdc'))
  assert.equal(selectTarget(devices),'phone')
  assert.throws(()=>selectTarget(devices,'unauth'),/未连接/)
  devices.push(...targets('pc TCP Connected localhost hdc'))
  assert.throws(()=>selectTarget(devices),/多台/)
  assert.equal(selectTarget(devices,'pc'),'pc')
  assert.throws(()=>selectTarget(devices,'missing'),/未连接/)
  assert.throws(()=>targets('phone USB Connected\n[Fail] invalid output'),/设备列表/)
})

test('the exact signed HAP is verified, updated in place and started on the same device', ()=>{
  const calls:string[][]=[]
  install('phone','selected.p7b',(args:string[])=>{
    calls.push(args)
    return args[2]==='install' ? '[Info]App install path:xxx msg:install bundle successfully.\nAppMod finish' : 'start ability successfully.'
  },(file:string,profile:string)=>calls.push(['verify',file,profile]))
  const file=calls[0][1]
  assert.equal(basename(file),'entry-default-signed.hap')
  assert.deepEqual(calls,[
    ['verify',file,'selected.p7b'],
    ['-t','phone','install','-r',file],
    ['-t','phone','shell','aa','start','-a','EntryAbility','-b','com.yunque.battle']
  ])
})

test('missing profile or rejected HAP prevents all installation commands', ()=>{
  const deny=()=>assert.fail('Unexpected device command')
  assert.throws(()=>install('phone',undefined,deny,deny),/缺少调试签名/)
  assert.throws(()=>install('phone','profile',deny,()=>{throw new Error('invalid signature')}),/invalid signature/)
})

test('HDC failure messages do not leak identifiers, start an absent app or trigger an uninstall', ()=>{
  const actions:string[]=[]
  const run=(args:string[])=>{actions.push(args[2]);return '[Fail] secret_id AppMod finish'}
  assert.throws(()=>install('phone','profile',run,()=>{}),(e:Error)=>e.message.includes('覆盖安装未成功')&&!e.message.includes('secret_id'))
  assert.deepEqual(actions,['install'])
  assert.throws(()=>install('phone','profile',(args:string[])=>{
    actions.push(args[2])
    return args[2]==='install'?'install bundle successfully.':'error: not started'
  },()=>{}),/未确认/)
  assert.deepEqual(actions,['install','install','shell'])
})
