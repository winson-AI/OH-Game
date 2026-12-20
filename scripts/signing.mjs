import { spawnSync } from 'node:child_process'
import { existsSync, mkdtempSync, readFileSync, rmSync, statSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import JSON5 from 'json5'

// DevEco handles encrypted credentials. Do not copy keys or print configuration.
export function deviceProfile(cwd) {
  let app
  try {
    app = JSON5.parse(readFileSync(join(cwd, 'build-profile.json5'), 'utf8')).app
  } catch {
    throw new Error('无法读取鸿蒙工程的 build-profile.json5，请在 DevEco Studio 检查工程配置。')
  }
  const selected = app?.products?.find(p => p.name === 'default')?.signingConfig
  const config = app?.signingConfigs?.find(c => c.name === selected)
  if (!selected || config?.type !== 'HarmonyOS' || !config.material) {
    throw new Error('缺少 HarmonyOS 真机签名。请在 DevEco Studio 打开 harmony，在 Signing Configs 为 default 配置目标设备的调试签名。')
  }
  for (const field of ['profile', 'certpath', 'storeFile']) {
    const path = config.material[field]
    if (typeof path !== 'string' || !statSync(resolve(cwd, path), {throwIfNoEntry:false})?.isFile()) {
      throw new Error(`本机签名配置中的 ${field} 文件不可用，请在 DevEco Studio 更新配置。`)
    }
  }
  return resolve(cwd, config.material.profile)
}

export function verifySignedHap(hap, profile, studio, sdk) {
  const jar = sdk && join(sdk, 'default/openharmony/toolchains/lib/hap-sign-tool.jar')
  if (!jar || !existsSync(jar)) throw new Error('缺少签名校验工具，请检查 DEVECO_SDK_HOME。')
  const java = ['jbr/Contents/Home/bin/java','jbr/bin/java.exe','jbr/bin/java']
    .map(path => join(studio, path)).find(path => existsSync(path)) ?? 'java'
  const temp = mkdtempSync(join(tmpdir(), 'yunq-verify-'))
  try {
    const extracted = join(temp, 'embedded.p7b')
    const cert = join(temp, 'chain.cer')
    const check = spawnSync(java, ['-jar', jar, 'verify-app', '-inFile', hap,
      '-outCertChain', cert, '-outProfile', extracted], {stdio:'ignore', cwd:temp})
    if (check.status !== 0 || !existsSync(cert) || !existsSync(extracted)) {
      throw new Error('SDK 未能验证 HAP 签名。请检查 Java 环境、调试证书和签名配置。')
    }
    if (!readFileSync(extracted).equals(readFileSync(profile))) {
      throw new Error('签名包内的 Profile 与选中的调试配置不一致，请重新签名。')
    }
    const report = join(temp,'profile.json')
    const result = spawnSync(java, ['-jar', jar, 'verify-profile', '-inFile', extracted,
      '-outFile', report], {stdio:'ignore', cwd:temp})
    if (result.status !== 0 || !existsSync(report)) throw new Error('SDK 未能验证调试 Profile。')
    let parsed
    try {
      parsed=JSON.parse(readFileSync(report,'utf8'))
      if(typeof parsed.content==='string') parsed.content=JSON.parse(parsed.content)
    } catch {
      throw new Error('无法读取 SDK 的 Profile 验证结果。')
    }
    return checkProfile(parsed)
  } finally {
    rmSync(temp, {recursive:true, force:true})
  }
}

// Return aggregate information only. The SDK report also contains identifiers.
export function checkProfile(result, now=Date.now()/1000) {
  const profile=result?.content
  if (result?.verifiedPassed !== true || profile?.type!=='debug' ||
      profile['bundle-info']?.['bundle-name']!=='com.yunque.battle') {
    throw new Error('请为 com.yunque.battle 选择已通过 SDK 校验的调试 Profile。')
  }
  const start=profile.validity?.['not-before'], end=profile.validity?.['not-after']
  if (!(start<=now && now<end)) throw new Error('调试 Profile 不在有效期内，请检查时间或更新配置。')
  const devices=profile['debug-info']?.['device-ids']
  return {deviceCount:Array.isArray(devices)?devices.length:0, expires:new Date(end*1000)}
}
