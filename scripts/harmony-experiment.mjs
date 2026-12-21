// Build the offline, debug-only game in a separate project. Never clear
// Game Service identifiers or change the active DevEco signing configuration.
import { execFileSync } from 'node:child_process'
import { cpSync, mkdirSync, mkdtempSync, rmSync, symlinkSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { deviceProfile } from './signing.mjs'

const args=process.argv.slice(2)
if(args.length && !(args[0]==='--install' &&
    (args.length===1 || (args.length===3 && args[1]==='--target' && args[2])))) {
  throw new Error('Usage: npm run harmony:experiment -- [--install [--target TARGET]]')
}
const root=fileURLToPath(new URL('../',import.meta.url))
const project=join(root,'harmony')
deviceProfile(project)
const dir=mkdtempSync(join(tmpdir(),'yunque-lab-'))
const output=join(root,'release/3d/YunQue-3D-offline-debug.hap')
const run=(script,...flags)=>execFileSync(process.execPath,[join('scripts',script),...flags],{cwd:dir,stdio:'inherit'})
try {
  for(const file of ['scripts/hap.mjs','scripts/device.mjs','scripts/signing.mjs',
    'harmony/AppScope','harmony/hvigor','harmony/hvigorfile.ts','harmony/oh-package.json5',
    'harmony/entry/build-profile.json5','harmony/entry/hvigorfile.ts','harmony/entry/oh-package.json5',
    'harmony/entry/src/main/ets','harmony/entry/src/main/resources']) {
    cpSync(join(root,file),join(dir,file),{recursive:true})
  }
  symlinkSync(join(root,'node_modules'),join(dir,'node_modules'),'dir')
  symlinkSync(join(project,'build-profile.json5'),join(dir,'harmony/build-profile.json5'),'file')
  cpSync(join(project,'module.example.json5'),join(dir,'harmony/entry/src/main/module.json5'))
  run('hap.mjs','--device')
  mkdirSync(join(root,'release/3d'),{recursive:true})
  cpSync(join(dir,'harmony/entry/build/default/outputs/default/entry-default-signed.hap'),output)
  console.log(output)
  if(args.length) run('device.mjs',...args)
} finally {
  rmSync(dir,{recursive:true,force:true})
}
