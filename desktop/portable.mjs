// One file for local browsers, the Windows installer and the Linux package.
import assert from 'node:assert/strict'
import { mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
import { build } from 'vite'

process.chdir(fileURLToPath(new URL('../', import.meta.url)))
const {version} = JSON.parse(readFileSync('package.json'))
const crest = 'data:image/svg+xml;base64,' + readFileSync('public/crest.svg').toString('base64')
const images = Object.fromEntries(readdirSync('public/art').filter(f => f.endsWith('.webp'))
  .map(f => [f.slice(0, -5), readFileSync('public/art/'+f).toString('base64')]))

// Reuse short object URLs when portraits are redrawn. Do not insert megabytes
// of image data into the DOM every time the roster or the scoreboard changes.
const artSource = `
const offlineArt = new Map(Object.entries(${JSON.stringify(images)}).map(([key,data]) => {
  const bytes = Uint8Array.from(atob(data), c => c.charCodeAt(0))
  return [key,URL.createObjectURL(new Blob([bytes], {type:'image/webp'}))]
}))
`
const {output} = await build({
  mode:'portable',
  build:{write:false, modulePreload:false, assetsInlineLimit:0},
  plugins:[{
    name:'offline-portraits', enforce:'pre',
    transform(source, id) {
      if (id.endsWith('/src/common.ts')) {
        const path = '`${import.meta.env.BASE_URL}art/${name}.webp`'
        assert.ok(source.includes(path),'Check the portrait loader before packaging')
        return artSource + source.replace(path, 'offlineArt.get(name)')
      }
      if (id.endsWith('/src/main.ts')) return source.replaceAll('${import.meta.env.BASE_URL}crest.svg',crest)
    },
  }],
})
const chunks = output.filter(f => f.type === 'chunk')
assert.equal(chunks.length,1)
let js = chunks[0].code
// Vite emits imported GLBs as separate assets. Embed them in the single-file
// edition so detailed heroes remain available without a local HTTP server.
for (const asset of output.filter(f => f.type === 'asset' && f.fileName.endsWith('.glb'))) {
  const path = '/' + asset.fileName
  assert.ok(js.includes(path), 'Missing model URL in the portable bundle: ' + asset.fileName)
  js = js.replaceAll(path, 'data:model/gltf-binary;base64,' + Buffer.from(asset.source).toString('base64'))
}
const styles = output.filter(f => f.fileName.endsWith('.css'))
assert.equal(styles.length,1)
let css = styles[0].source
for (const font of output.filter(f => f.fileName.endsWith('.woff2'))) {
  css = css.replaceAll('/'+font.fileName, 'data:font/woff2;base64,'+Buffer.from(font.source).toString('base64'))
}
const license = readFileSync('public/ma-shan-zheng-license.txt','utf8')
const threeLicense = readFileSync('public/three-license.txt','utf8')
const html = output.find(f => f.fileName === 'index.html').source
  .replace('/crest.svg',crest)
  .replace(/<link rel="preload"[^>]*>/g,'')
  .replace(/<link rel="stylesheet"[^>]*>/,()=>'<style>'+css+'</style>')
  .replace(/<script [^>]*src="[^"]*"[^>]*><\/script>/,'')
  .replace('</body>',()=>`<script type="text/plain" id="font-license">${license}</script>
    <script type="text/plain" id="three-license">${threeLicense}</script>
    <script type="module">${js.replace(/<\/script/gi,'<\\/script')}</script>
  </body>`)
assert.ok(html.includes('data:font/woff2') && html.includes('image/webp'))
assert.doesNotMatch(html,/(?:src="|url\()["']?\/(?:art|assets|crest)/)
const file = process.env.OH_GAME_PORTABLE_OUTPUT || 'release/github/OH-Game-'+version+'-offline.html'
mkdirSync(dirname(file),{recursive:true})
writeFileSync(file,html)
console.log(file)
