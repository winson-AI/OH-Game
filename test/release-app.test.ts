import test, { type TestContext } from 'node:test'
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, utimesSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { checkReleaseProfile, releaseApp } from '../scripts/release-app.mjs'

const bundleName = 'com.yunque.battle'
const content = {
  type:'release', 'app-distribution-type':'app_gallery', 'bundle-info':{'bundle-name':bundleName},
  validity:{'not-before':10,'not-after':4_000_000_000},
}
const valid = {verifiedPassed:true, content}

test('only a verified, current AppGallery release Profile for this game is accepted',()=>{
  assert.equal(checkReleaseProfile({...valid,content:JSON.stringify(content)},10).getTime(),4_000_000_000_000)
  for(const time of [9,4_000_000_000]) assert.throws(()=>checkReleaseProfile(valid,time),/有效期/)
  for(const change of [{type:'debug'},{'app-distribution-type':'os_integration'},
    {'app-distribution-type':undefined},{'bundle-info':{'bundle-name':'other'}},
    {validity:{'not-before':'10','not-after':20}},{validity:{'not-after':100}}]) {
    assert.throws(()=>checkReleaseProfile({...valid,content:{...content,...change}},15),/Profile/)
  }
  assert.throws(()=>checkReleaseProfile({...valid,verifiedPassed:false}),/验签/)
})

// Real ZIP containers under an isolated test root. No signing tools, builds,
// device access, real credentials or network calls occur in these tests.
function fixture(t:TestContext) {
  const dir=mkdtempSync(join(tmpdir(),'yunq-app-test-'))
  t.after(()=>rmSync(dir,{recursive:true,force:true}))
  const cwd=join(dir,'harmony')
  function write(file:string, data:string|Buffer) {
    mkdirSync(dirname(file),{recursive:true})
    writeFileSync(file,data)
  }
  const metadata=[{name:'client_id',value:'12345678'},{name:'app_id',value:'456789123'}]
  const module={name:'entry',type:'entry',metadata}
  const app={bundleName,versionName:'1.0.0',versionCode:12,debug:false,buildMode:'release'}
  const pack={summary:{app:{bundleName,version:{name:'1.0.0',code:12}},
    modules:[{distro:{moduleName:'entry',moduleType:'entry'}}]}}
  const profile='example.p7b'
  const product='store'
  const material={profile,certpath:'example.cer',storeFile:'example.p12',keyAlias:'alias',
    keyPassword:'never-output',storePassword:'never-output',signAlg:'SHA256withECDSA'}
  for(const name of [profile,material.certpath,material.storeFile]) write(join(cwd,name),'placeholder')
  const config={app:{products:[{name:product,signingConfig:'release'}],
    signingConfigs:[{name:'release',type:'HarmonyOS',material}],buildModeSet:[{name:'release'}]},
    modules:[{name:'entry',targets:[{name:'default',applyToProducts:[product]}]}]}
  const configPath=join(cwd,'build-profile.json5'), modulePath=join(cwd,'entry/src/main/module.json5')
  write(configPath,'// Synthetic JSON5\n'+JSON.stringify(config))
  write(modulePath,JSON.stringify({module}))
  write(join(cwd,'AppScope/app.json5'),JSON.stringify({app}))
  const index='resources/rawfile/game/index.html'
  write(join(cwd,'entry/src/main',index),'current')
  const hapPath=join(cwd,'entry/build/store/outputs/default/entry-default-unsigned.hap')
  const appPath=join(cwd,'build/outputs/store/harmony-store-signed.app')
  const files:Record<string,string>={'module.json':JSON.stringify({app,module}),'ets/modules.abc':'bytecode',
    [index]:'current','pack.info':JSON.stringify(pack)}
  const zip=(files:Record<string,string|Buffer>)=>{
    const work=mkdtempSync(join(dir,'zip-'))
    for(const [name,body] of Object.entries(files)) write(join(work,name),body)
    return execFileSync('zip',['-q','-X','-0','-',...Object.keys(files)],{cwd:work})
  }
  const calls:string[]=[]
  const mock={profile:valid,profileOK:true,appOK:true,hapOK:false,buildOK:true,stale:false,different:false,
    direct:false,extra:false,pack,files,repack:false,changedCode:false,signatureBlock:false}
  const run=(file:string,args:string[],options:{stdio:string})=>{
    assert.equal(options.stdio,'ignore')
    assert.ok(!args.some(v=>v.includes('never-output')))
    const value=(flag:string)=>args[args.indexOf(flag)+1]
    if(args.includes('verify-profile')){
      calls.push('profile')
      assert.equal(readFileSync(value('-inFile'),'utf8'),'placeholder')
      write(value('-outFile'),JSON.stringify(mock.profile))
      return {status:mock.profileOK?0:1}
    }
    if(args.includes('assembleApp')){
      calls.push('build')
      assert.match(file,/hvigorw(\.bat)?$/)
      assert.equal(value('--mode'),'project')
      for(const arg of ['buildMode=release','product=store','enableSignTask=true','--no-incremental']) assert.ok(args.includes(arg))
      if(!mock.stale) {
        const hap=zip(files)
        if(!mock.direct) write(hapPath,hap)
        const info=JSON.stringify(mock.pack,null,mock.repack?'\t':undefined)
        const inner:Record<string,string>={...files,'pack.info':info}
        if(mock.changedCode) inner['ets/modules.abc']='unexpected'
        let embedded=mock.repack?zip(inner):hap
        if(mock.signatureBlock) {
          // Preserve all member contents and the ZIP directory. An unverified
          // block before the directory must force independent SDK verification.
          const offset=embedded.readUInt32LE(embedded.length-6)
          const block=Buffer.from('synthetic invalid signature')
          embedded=Buffer.concat([embedded.subarray(0,offset),block,embedded.subarray(offset)])
          embedded.writeUInt32LE(offset+block.length,embedded.length-6)
        }
        const entries:Record<string,string|Buffer>={'entry-default.hap':embedded,'pack.info':info}
        if(mock.extra) entries['other.hap']=hap
        write(appPath,zip(entries))
      }
      return {status:mock.buildOK?0:1}
    }
    assert.ok(args.includes('verify-app'))
    const inner=value('-inFile').endsWith('.hap')
    calls.push(inner?'hap':'app')
    write(value('-outProfile'),mock.different?'different':'placeholder')
    write(value('-outCertChain'),'synthetic')
    return {status:(inner?mock.hapOK:mock.appOK)?0:1}
  }
  return {mock,config,configPath,modulePath,appPath,calls,write,app,module,build:(checkOnly=false)=>releaseApp({cwd,product,checkOnly,run})}
}

test('preflight rejects an implicit signer, invalid metadata and malformed local data without echoing it',t=>{
  const f=fixture(t)
  for(const value of ['','0','000','TBD','-1',123]) {
    f.write(f.modulePath,JSON.stringify({module:{metadata:[{name:'client_id',value},{name:'app_id',value:'22'}]}}))
    assert.throws(()=>f.build(true),/client_id/)
  }
  f.config.app.products[0].signingConfig='debug'
  f.write(f.configPath,JSON.stringify(f.config))
  assert.throws(()=>f.build(),/正式 HarmonyOS/)
  f.write(f.configPath,"{storePassword:'never-output'")
  assert.throws(()=>f.build(),(err:Error)=>!err.message.includes('never-output'))
  assert.deepEqual(f.calls,[])
})

test('input Profile is verified before any build, including preflight-only mode',t=>{
  const f=fixture(t)
  assert.ok(f.build(true).expires)
  f.mock.profileOK=false
  assert.throws(()=>f.build(),/SDK/)
  f.mock.profileOK=true
  f.mock.profile={...valid,content:{...content,type:'debug'}}
  assert.throws(()=>f.build(),/发布 Profile/)
  assert.deepEqual(f.calls,['profile','profile','profile'])
  assert.equal(existsSync(f.appPath),false)
})

test('an AppGallery Profile for another app ID is rejected even with the same bundle name',t=>{
  const f=fixture(t)
  f.mock.profile={...valid,content:{...content,'bundle-info':{
    ...content['bundle-info'],'app-identifier':'987654321',
  }}}
  assert.throws(()=>f.build(true),/APP ID/)
  assert.deepEqual(f.calls,['profile'])
  assert.equal(existsSync(f.appPath),false)
})

test('accept a fresh signed APP with matching module, Profile, version, assets and login IDs',t=>{
  const f=fixture(t)
  const result=f.build()
  assert.equal(result.app,f.appPath)
  assert.equal(result.coveredByApp,true)
  assert.equal(result.sha256,createHash('sha256').update(readFileSync(f.appPath)).digest('hex'))
  assert.deepEqual(f.calls,['profile','build','app'])
})

test('a stale APP cannot survive a failed or no-op build',t=>{
  const f=fixture(t)
  f.write(f.appPath,'old')
  utimesSync(f.appPath,10,10)
  f.mock.stale=true
  f.mock.buildOK=false
  assert.throws(()=>f.build(),/Hvigor/)
  f.mock.buildOK=true
  assert.throws(()=>f.build(),/新的签名 APP/)
})

test('DevEco can reformat pack.info but no module code or semantic metadata can change',t=>{
  const f=fixture(t)
  f.mock.repack=true
  assert.equal(f.build().coveredByApp,true)
  assert.deepEqual(f.calls,['profile','build','app'])
  f.mock.direct=true // Same files left by an earlier build cannot provide coverage.
  assert.throws(()=>f.build(),/SDK 验签/)
  f.mock.direct=false
  f.mock.changedCode=true
  assert.throws(()=>f.build(),/SDK 验签/)
  f.mock.changedCode=false
  f.mock.files['pack.info']=JSON.stringify({...f.mock.pack,unexpected:true})
  assert.throws(()=>f.build(),/SDK 验签/)
})

test('a signature block cannot take the unsigned path even when all members match',t=>{
  const f=fixture(t)
  f.mock.repack=true
  f.mock.signatureBlock=true
  assert.throws(()=>f.build(),/SDK 验签/)
  assert.equal(f.calls.at(-1),'hap')
  f.mock.hapOK=true
  assert.equal(f.build().coveredByApp,false)
})

test('invalid APP signature, mismatched Profile, unexpected modules and wrong versions fail closed',t=>{
  const f=fixture(t)
  f.mock.appOK=false
  assert.throws(()=>f.build(),/SDK 验签/)
  f.mock.appOK=true
  f.mock.different=true
  assert.throws(()=>f.build(),/内嵌 Profile/)
  f.mock.different=false
  f.mock.extra=true
  assert.throws(()=>f.build(),/唯一/)
  f.mock.extra=false
  f.mock.pack.summary.app.version.code++
  assert.throws(()=>f.build(),/版本/)
})

test('nested HAP must be the new module input or pass its own SDK check, with matching metadata and files',t=>{
  const f=fixture(t)
  f.mock.direct=true
  assert.throws(()=>f.build(),/SDK 验签/)
  assert.equal(f.calls.at(-1),'hap')
  f.mock.hapOK=true
  assert.equal(f.build().coveredByApp,false)
  f.mock.files['resources/rawfile/game/index.html']='old'
  assert.throws(()=>f.build(),/游戏资源/)
  f.module.metadata[0].value='98765'
  f.mock.files['module.json']=JSON.stringify({module:f.module,app:f.app})
  assert.throws(()=>f.build(),/登录配置/)
  f.module.metadata[0].value='12345678'
  f.mock.files['module.json']=JSON.stringify({module:f.module,app:{...f.app,debug:true}})
  assert.throws(()=>f.build(),/发布信息/)
  f.mock.files['module.json']=JSON.stringify({module:f.module,app:{...f.app,buildMode:'debug'}})
  assert.throws(()=>f.build(),/发布信息/)
})
