// From the project root: node scripts/release-app.mjs --check
// npm run harmony:sync && node scripts/release-app.mjs [--product default] [--signing release]
// Only prints a validated local output. It never changes the signing config or uploads.
import { spawnSync } from 'node:child_process'
import { createHash, X509Certificate } from 'node:crypto'
import { copyFileSync, cpSync, existsSync, lstatSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, renameSync, rmSync, statSync, writeFileSync } from 'node:fs'
import { homedir, tmpdir } from 'node:os'
import { basename, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { isDeepStrictEqual, parseArgs } from 'node:util'
import JSON5 from 'json5'

const bundle = 'com.yunque.battle'
const project = fileURLToPath(new URL('../harmony/', import.meta.url))
class ReleaseError extends Error {}
function requireValid(ok, message) {
  if (!ok) throw new ReleaseError(message)
}

function json(bytes, message) {
  try { return JSON5.parse(String(bytes)) } catch { throw new ReleaseError(message) }
}
function config(root, name) {
  try { return JSON5.parse(readFileSync(join(root, name), 'utf8')) }
  catch { throw new ReleaseError('无法读取或解析工程的 ' + name + '。') }
}
function named(list, name) {
  const matches = Array.isArray(list) && list.filter(item => item?.name === name)
  return matches?.length === 1 ? matches[0] : undefined
}

export function checkReleaseProfile(report, now = Date.now()/1000) {
  let content = report?.content
  if (typeof content === 'string') content = json(content, 'SDK 的 Profile 校验报告无效。')
  requireValid(report?.verifiedPassed === true && content?.type === 'release' &&
    content['app-distribution-type'] === 'app_gallery' &&
    content['bundle-info']?.['bundle-name'] === bundle,
    '需要 SDK 验签通过、适用于 com.yunque.battle 的应用市场发布 Profile（release、app_gallery）。')
  const from = content.validity?.['not-before'], until = content.validity?.['not-after']
  requireValid(Number.isSafeInteger(from) && Number.isSafeInteger(until) && from <= now && now < until &&
    Number.isFinite(new Date(until*1000).valueOf()), '发布 Profile 不在有效期内。')
  return new Date(until*1000)
}

function gameIds(module) {
  return ['client_id','app_id'].map(key => {
    const value = named(module?.metadata, key)?.value
    requireValid(typeof value === 'string' && /^[1-9]\d*$/.test(value),
      '请在 entry 模块 metadata 配置真实的非零数字字符串 client_id 和 app_id。')
    return value
  })
}

function settings(root, product, signing, keychain=false) {
  requireValid(/^[\w-]+$/.test(product) && signing.trim() && !/^debug$/i.test(signing), '请指定正式产品和签名配置。')
  const { app, modules } = config(root, 'build-profile.json5')
  const mode = named(app?.buildModeSet, 'release')
  const selected = named(app?.products, product)
  const entry = named(modules, 'entry')
  const targets = entry?.targets?.filter(t => (t.applyToProducts ?? ['default']).includes(product))
  const signer = named(app?.signingConfigs, signing)
  requireValid(mode && selected && (keychain ? !app.signingConfigs?.length :
    selected.signingConfig === signing && signer?.type === 'HarmonyOS'),
    '请在 DevEco 中为目标产品显式选择正式 HarmonyOS 签名配置，并启用 release 构建模式。')
  requireValid(targets?.length === 1 && /^[\w-]+$/.test(targets[0].name) &&
    !mode.buildOption?.debuggable && !selected.buildOption?.debuggable,
    '请检查 entry 的产品映射，发布构建不能启用调试。')
  const dir = join(homedir(),'.ohos/yunque-release')
  const material = keychain ? {
    profile:join(dir,'YunQueGalleryRelease.p7b'), certpath:join(dir,'YunQueRelease.cer'),
    storeFile:join(dir,'yunque-release.p12')
  } : signer.material
  for (const key of keychain ? [] : ['keyAlias', 'keyPassword', 'storePassword', 'signAlg', 'profile', 'certpath', 'storeFile']) {
    requireValid(typeof material?.[key] === 'string' && material[key].trim(), '正式签名配置不完整。')
  }
  for (const key of ['profile', 'certpath', 'storeFile']) {
    const f = statSync(resolve(root, material[key]), {throwIfNoEntry:false})
    requireValid(f?.isFile() && f.size > 0, '正式签名所需的证书、密钥库或 Profile 不可用。')
  }
  const source = config(root, 'AppScope/app.json5').app
  const versionCode = selected.versionCode ?? source.versionCode
  const versionName = selected.versionName ?? source.versionName
  requireValid(source.bundleName === bundle && (selected.bundleName ?? bundle) === bundle &&
    !source.debug && Number.isSafeInteger(versionCode) && versionCode > 0 &&
    typeof versionName === 'string' && versionName.length, '工程包名或正式版本信息无效。')
  const ids = gameIds(config(root, 'entry/src/main/module.json5').module)
  const target = targets[0].name
  const artifact = selected.output?.artifactName ?? basename(root)+'-'+product+'-signed'
  requireValid(typeof artifact === 'string' && /^[\w.-]+$/.test(artifact), '应用包输出名称无效。')
  return {
    versionCode, versionName, ids, profile:resolve(root, material.profile), certificate:resolve(root, material.certpath),
    app:join(root, 'build/outputs', product, artifact+'.app'),
    unsigned:join(root, 'entry/build', product, 'outputs', target, 'entry-'+target+'-unsigned.hap'),
  }
}

function unzip(path, name) {
  // Never extract an archive-supplied path to disk. Only read named entries.
  const args = name ? ['-p', path, name] : ['-Z','-1',path]
  const result = spawnSync('unzip', args, {maxBuffer:64*1024*1024, timeout:30000,
    env:{...process.env, UNZIP:'', UNZIPOPT:'', ZIPINFO:'', ZIPINFOOPT:''}})
  requireValid(result.status === 0 && result.stdout?.length, '无法读取发布包，请检查文件和 unzip。')
  return result.stdout
}

function checkPackage(file, expected, app) {
  const names = unzip(file).toString().trimEnd().split(/\r?\n/)
  requireValid(new Set(names).size === names.length, '发布包中存在重复文件。')
  const info = json(unzip(file, 'pack.info'), '发布包的 pack.info 无效。').summary
  requireValid(info?.app?.bundleName === bundle && info.app.version?.code === expected.versionCode &&
    info.app.version.name === expected.versionName && info.modules?.length === 1 &&
    info.modules[0]?.distro?.moduleName === 'entry' && info.modules[0].distro.moduleType === 'entry',
    '发布包的包名、版本或 entry 模块不匹配。')
  if (app) {
    const haps = names.filter(n => /\.(hap|hsp)$/i.test(n))
    requireValid(haps.length === 1 && /^entry-[\w-]+\.hap$/.test(haps[0]), 'APP 必须包含唯一的 entry HAP。')
    return unzip(file, haps[0])
  }
  const manifest = json(unzip(file, 'module.json'), 'HAP 的 module.json 无效。')
  requireValid(manifest?.app?.bundleName === bundle && manifest.app.versionCode === expected.versionCode &&
    manifest.app.versionName === expected.versionName && manifest.app.buildMode === 'release' &&
    !manifest.app.debug && !manifest.app.debuggable &&
    manifest.module?.name === 'entry' && manifest.module.type === 'entry' && !manifest.module.debuggable &&
    gameIds(manifest.module).every((id,i) => id === expected.ids[i]), 'HAP 的发布信息或游戏登录配置不匹配。')
}

// A HAP signature block sits between the last ZIP entry and the central
// directory. Only accept contiguous classic ZIP records as unsigned inputs.
// Unknown layouts, including ZIP64, must pass independent SDK verification.
function contiguousZip(bytes) {
  const end = bytes.length - 22
  if (end < 0 || bytes.readUInt32LE(end) !== 0x06054b50 || bytes.readUInt16LE(end+20) ||
      bytes.readUInt32LE(end+4) || bytes.readUInt16LE(end+8) !== bytes.readUInt16LE(end+10)) return false
  const directory = bytes.readUInt32LE(end+16)
  if (directory + bytes.readUInt32LE(end+12) !== end) return false
  let local = 0, index = directory
  for (let i = 0; i < bytes.readUInt16LE(end+10); i++) {
    if (index+46 > end || bytes.readUInt32LE(index) !== 0x02014b50 ||
        local+30 > directory || bytes.readUInt32LE(local) !== 0x04034b50 ||
        bytes.readUInt32LE(index+42) !== local) return false
    const descriptor = bytes.readUInt16LE(local+6) & 8
    local += 30 + bytes.readUInt16LE(local+26) + bytes.readUInt16LE(local+28) + bytes.readUInt32LE(index+20)
    if (descriptor) {
      if (local+16 > directory || bytes.readUInt32LE(local) !== 0x08074b50 ||
          !bytes.subarray(local+4,local+16).equals(bytes.subarray(index+16,index+28))) return false
      local += 16
    }
    index += 46 + bytes.readUInt16LE(index+28) + bytes.readUInt16LE(index+30) + bytes.readUInt16LE(index+32)
  }
  return local === directory && index === end
}

function matchesUnsigned(source, hap, payload, app) {
  if (!contiguousZip(payload)) return false
  if (source.equals(payload)) return true
  if (!contiguousZip(source)) return false
  // DevEco 6 rewrites ZIP creator fields and pretty-prints pack.info while
  // packaging. Compare every member, allowing only that JSON reformat.
  const input = hap+'.input'
  writeFileSync(input,source,{mode:0o600})
  const list = file => unzip(file).toString().trimEnd().split(/\r?\n/).sort()
  const names = list(hap)
  return names.includes('pack.info') && names.length === new Set(names).size &&
    isDeepStrictEqual(names, list(input)) && names.every(name => {
      if (!/^[\w./-]+$/.test(name)) return false
      const packed = unzip(hap,name), original = unzip(input,name)
      if (name !== 'pack.info') return packed.equals(original)
      return packed.equals(unzip(app,name)) &&
        isDeepStrictEqual(json(packed,'内嵌 pack.info 无效。'), json(original,'构建输入 pack.info 无效。'))
    })
}

function compareAssets(root, hap) {
  const prefix = 'resources/rawfile/game/'
  const base = join(root,'entry/src/main')
  const files = readdirSync(join(base,prefix),{recursive:true,withFileTypes:true})
    .filter(f => f.isFile()).map(f => join(f.parentPath,f.name).slice(base.length+1).replaceAll('\\','/')).sort()
  const packed = unzip(hap).toString().trimEnd().split(/\r?\n/).filter(p => p.startsWith(prefix) && !p.endsWith('/')).sort()
  requireValid(files.includes(prefix+'index.html') && files.length === packed.length && files.every((name,i) =>
    name === packed[i] && /^[\w./-]+$/.test(name) && unzip(hap,name).equals(readFileSync(join(base,name)))),
    '内嵌游戏资源与本机不一致，请同步后重新构建。')
}

function fresh(path, previous, start) {
  const file = lstatSync(path, {throwIfNoEntry:false})
  return file?.isFile() === true && file.size > 0 && file.mtimeMs >= start && file.mtimeMs !== previous
}

function checkBinding(checked, selected) {
  const data = typeof checked.content === 'string' ? JSON.parse(checked.content) : checked.content
  const info = data['bundle-info']
  const id = info['app-identifier']
  if (id) requireValid(String(id) === selected.ids[1], 'Profile 与模块配置的 APP ID 不一致。')
  if (!info['distribution-certificate']) return
  const text = info['distribution-certificate']
  const certificate = new X509Certificate(text.includes('BEGIN CERTIFICATE') ? text : Buffer.from(text,'base64'))
  const chain = readFileSync(selected.certificate,'utf8').match(/-----BEGIN CERTIFICATE-----[\s\S]+?-----END CERTIFICATE-----/g) ?? []
  requireValid(!certificate.ca && chain.some(pem => new X509Certificate(pem).raw.equals(certificate.raw)),
    '发布证书与 Profile 不匹配。')
  return certificate
}

// An isolated project prevents selection of the local device signing profile.
// Only the Swift process has access to the keychain password.
function releaseMac(checkOnly) {
  requireValid(process.platform === 'darwin', '钥匙串签名需要 macOS 和 DevEco Studio。')
  const stage = mkdtempSync(join(tmpdir(),'yunq-assemble-'))
  const cwd = join(stage,'harmony')
  try {
    mkdirSync(join(cwd,'entry'),{recursive:true})
    for (const item of ['hvigor','hvigorfile.ts','oh-package.json5','AppScope',
      'entry/hvigorfile.ts','entry/oh-package.json5','entry/build-profile.json5','entry/src']) {
      cpSync(join(project,item),join(cwd,item),{recursive:true})
    }
    copyFileSync(join(project,'build-profile.example.json5'),join(cwd,'build-profile.json5'))
    const result = releaseApp({cwd,checkOnly,keychain:true})
    if (checkOnly) return result
    const version = config(cwd,'AppScope/app.json5').app.versionName
    requireValid(/^\d+\.\d+\.\d+$/.test(version),'正式版本名格式错误。')
    const dir = join(project,'../release/harmony',version,'appgallery')
    mkdirSync(dir,{recursive:true})
    const file = join(dir,'YunQue-'+version+'-release-signed.app')
    const bytes = readFileSync(result.app)
    requireValid(createHash('sha256').update(bytes).digest('hex')===result.sha256,'验签后产物已改变。')
    const pending = mkdtempSync(join(dir,'.pending-'))
    try {
      writeFileSync(join(pending,'verified.app'),bytes,{mode:0o600})
      renameSync(join(pending,'verified.app'),file)
      writeFileSync(file+'.sha256',result.sha256+'  '+basename(file)+'\n')
    } finally { rmSync(pending,{recursive:true,force:true}) }
    return {...result,app:file}
  } finally { rmSync(stage,{recursive:true,force:true}) }
}

// SDK reports and logs may contain identifiers. Do not relay their text.
export function releaseApp({cwd=project, product='default', signing='release', checkOnly=false, run=spawnSync, keychain=false}={}) {
  const selected = settings(cwd, product, signing, keychain)
  const studio = (!keychain && (process.env.DEVECO_HOME || process.env.DevECO_DIR)) || '/Applications/DevEco-Studio.app/Contents'
  const sdk = (!keychain && process.env.DEVECO_SDK_HOME) || join(studio,'sdk')
  const jar = join(sdk, 'default/openharmony/toolchains/lib/hap-sign-tool.jar')
  const java = ['jbr/Contents/Home/bin/java','jbr/bin/java.exe','jbr/bin/java']
    .map(name => join(studio,name)).find(existsSync) ?? 'java'
  const temp = mkdtempSync(join(tmpdir(),'yunq-release-'))
  try {
    const profile = readFileSync(selected.profile)
    const input = join(temp,'input.p7b'), report = join(temp,'verified.json')
    writeFileSync(input,profile,{mode:0o600})
    const verify = (...args) => run(java,['-jar',jar,...args],{cwd:temp,stdio:'ignore',timeout:90000}).status === 0
    requireValid(verify('verify-profile','-inFile',input,'-outFile',report) && existsSync(report),
      'SDK 未能验证输入发布 Profile，请检查 DevEco SDK 和发布签名。')
    const checked = json(readFileSync(report),'无法解析 SDK 验签报告。')
    const expires = checkReleaseProfile(checked)
    const certificate = checkBinding(checked,selected)
    if (keychain) requireValid(certificate,'发布 Profile 缺少分发证书。')
    if (checkOnly) return {expires}

    const previous = file => lstatSync(file,{throwIfNoEntry:false})?.mtimeMs
    const oldApp = previous(selected.app), oldHap = previous(selected.unsigned)
    const windows = process.platform === 'win32'
    const hvigor = join(studio,'tools/hvigor/bin',windows ? 'hvigorw.bat' : 'hvigorw')
    const start = Date.now()
    const built = run(hvigor,['--mode','project','-p','product='+product,'-p','buildMode=release',
      '-p','enableSignTask='+(!keychain),'assembleApp','--no-daemon','--no-incremental'],{
      cwd,env:{...process.env,DEVECO_SDK_HOME:sdk,NODE_HOME:join(studio,'tools/node')},stdio:'ignore',shell:windows,
    })
    requireValid(built.status === 0,'Hvigor 正式构建失败，请在 DevEco Studio 查看本地诊断。')
    if (keychain) {
      const swift = fileURLToPath(new URL('./sign-release.swift',import.meta.url))
      const signed = run('/usr/bin/swift',[swift],{cwd:resolve(cwd,'..'),stdio:'ignore',timeout:90000,
        env:{HOME:homedir(),PATH:'/usr/bin:/bin',LANG:'en_US.UTF-8'}})
      requireValid(signed.status===0,'钥匙串签名失败，请检查本机钥匙串与正式签名材料。')
    }
    requireValid(fresh(selected.app,oldApp,start),'本次构建没有生成新的签名 APP。')
    const artifact = readFileSync(selected.app)
    const app = join(temp,'release.app')
    writeFileSync(app,artifact,{mode:0o600})
    function verifyPackage(file) {
      const cert = file+'.cer', embedded = file+'.p7b'
      requireValid(verify('verify-app','-inFile',file,'-outCertChain',cert,'-outProfile',embedded) &&
        statSync(cert,{throwIfNoEntry:false})?.size && existsSync(embedded) && readFileSync(embedded).equals(profile),
        'SDK 验签失败或内嵌 Profile 与正式配置不一致。')
      if (certificate) checkBinding(checked,{...selected,certificate:cert})
    }
    verifyPackage(app)
    const hap = join(temp,'entry.hap')
    const payload = checkPackage(app,selected,true)
    writeFileSync(hap,payload,{mode:0o600})
    // Hvigor normally packages the unsigned module and signs the outer APP.
    // Signed modules always take the SDK verification path, with no fallback.
    const coveredByApp = fresh(selected.unsigned,oldHap,start) &&
      matchesUnsigned(readFileSync(selected.unsigned),hap,payload,app)
    if (!coveredByApp) verifyPackage(hap)
    checkPackage(hap,selected,false)
    compareAssets(cwd,hap)
    checkReleaseProfile(checked)
    const current = settings(cwd,product,signing,keychain)
    requireValid(JSON.stringify(current) === JSON.stringify(selected) && profile.equals(readFileSync(current.profile)) &&
      artifact.equals(readFileSync(current.app)), '构建期间配置或发布文件发生变化，请重新构建。')
    return {expires,app:current.app,sha256:createHash('sha256').update(artifact).digest('hex'),coveredByApp}
  } finally { rmSync(temp,{recursive:true,force:true}) }
}

if (import.meta.main) {
  try {
    const {values} = parseArgs({options:{check:{type:'boolean'},product:{type:'string'},signing:{type:'string'},keychain:{type:'boolean'}}})
    requireValid(!values.keychain || (!values.product && !values.signing),'钥匙串构建固定使用独立的 default 产品。')
    const result = values.keychain ? releaseMac(values.check) :
      releaseApp({checkOnly:values.check,product:values.product,signing:values.signing})
    console.log('应用市场发布 Profile 校验通过，有效期至 '+result.expires.toISOString()+'。')
    if (result.app) {
      console.log(result.coveredByApp ? 'APP 验签通过，内嵌 HAP 与本次构建输入一致。' : 'APP 和内嵌 HAP 均已独立验签。')
      console.log(result.sha256+'  '+result.app)
    }
  } catch (error) {
    console.error(error instanceof ReleaseError ? error.message : '发布检查失败，请核对本地配置、文件权限和命令参数。')
    process.exitCode = 1
  }
}
