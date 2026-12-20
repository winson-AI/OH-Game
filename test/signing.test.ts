import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { checkProfile, deviceProfile } from '../scripts/signing.mjs'

test('a debug Profile must match this app, pass verification and be in date',()=>{
  const content={
    type:'debug','bundle-info':{'bundle-name':'com.yunque.battle'},
    validity:{'not-before':10,'not-after':20},'debug-info':{'device-ids':['private-id']}
  }
  const valid={verifiedPassed:true,content}
  assert.deepEqual(checkProfile(valid,10),{deviceCount:1,expires:new Date(20000)})
  for(const time of [9,20]) assert.throws(()=>checkProfile(valid,time),/有效期/)
  assert.throws(()=>checkProfile({...valid,verifiedPassed:false},15),/调试 Profile/)
  for(const change of [{type:'release'},{'bundle-info':{'bundle-name':'other'}}]) {
    assert.throws(()=>checkProfile({...valid,content:{...content,...change}},15),/调试 Profile/)
  }
})

test('device builds require the selected HarmonyOS signing material and accept IDE JSON5', t=>{
  const root=mkdtempSync(join(tmpdir(),'yunq-profile-test-'))
  t.after(()=>rmSync(root,{recursive:true,force:true}))
  const path=join(root,'build-profile.json5')
  const config=(selected:string,type:string)=>writeFileSync(path,`{
    app:{
      products:[{name:'default',signingConfig:'${selected}'}],
      signingConfigs:[{name:'local',type:'${type}',material:{
        profile:'local.p7b',certpath:'local.cer',storeFile:'local.p12',
      }}],
    }
  }`)
  writeFileSync(path,'{ app:{signingConfigs:[],products:[]} }')
  assert.throws(()=>deviceProfile(root),/缺少 HarmonyOS/)
  config('other','HarmonyOS')
  assert.throws(()=>deviceProfile(root),/缺少 HarmonyOS/)
  config('local','OpenHarmony')
  assert.throws(()=>deviceProfile(root),/缺少 HarmonyOS/)
  config('local','HarmonyOS')
  for (const [name,field] of [['local.p7b','profile'],['local.cer','certpath'],['local.p12','storeFile']]) {
    assert.throws(()=>deviceProfile(root),new RegExp(field))
    writeFileSync(join(root,name),'fixture for path resolution only')
  }
  assert.equal(deviceProfile(root),join(root,'local.p7b'))
})

test('malformed signing configuration never prints the input value', t=>{
  const root=mkdtempSync(join(tmpdir(),'yunq-invalid-test-'))
  t.after(()=>rmSync(root,{recursive:true,force:true}))
  writeFileSync(join(root,'build-profile.json5'),"{app: {storePassword: 'DO_NOT_PRINT'")
  assert.throws(()=>deviceProfile(root),(e:Error)=>e.message.includes('无法读取')&&!e.message.includes('DO_NOT_PRINT'))
})
