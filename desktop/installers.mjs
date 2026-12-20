// Build Windows and Debian desktop launchers around the very same offline HTML.
// Requires Playwright Chromium, NSIS 3 and dpkg-deb. All paths are per build.
import { chromium, expect } from '@playwright/test'
import { execFileSync } from 'node:child_process'
import { copyFileSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import assert from 'node:assert/strict'

process.chdir(fileURLToPath(new URL('../', import.meta.url)))
const {version} = JSON.parse(readFileSync('package.json'))
assert.match(version,/^\d+\.\d+\.\d+$/)
const prefix = resolve('release/github/OH-Game-'+version)
const html = prefix+'-offline.html'
const work = mkdtempSync(join(tmpdir(),'oh-game-'))
const run = (cmd,...args) => execFileSync(cmd,args,{cwd:work,stdio:'inherit'})

async function checkGame(page) {
  const errors = []
  page.on('pageerror', error => errors.push(error.message))
  page.on('request', request => { if (/^https?:/.test(request.url())) errors.push(request.url()) })
  await page.context().setOffline(true)
  await page.goto(pathToFileURL(html).href)
  await expect(page.locator('h1')).toHaveText('照夜')
  await expect(page.locator('.card')).toHaveCount(10)
  await page.evaluate(async () => {
    await document.fonts.ready
    for (const face of document.querySelectorAll('.card .portrait')) {
      const img = new Image()
      img.src = getComputedStyle(face).backgroundImage.slice(5,-2)
      await img.decode()
    }
  })
  await page.keyboard.press('Enter')
  await expect(page.locator('.scene')).toBeFocused()
  await page.keyboard.press('q')
  await expect(page.locator('.spell b').first()).not.toBeEmpty()
  await page.reload()
  await page.locator('.watch-toggle').click()
  await page.locator('.start').click()
  await expect(page.locator('.watch-face')).toHaveCount(10)
  assert.deepEqual(errors,[])
  console.log('Offline file passed image, player, skill and spectator checks')
}

async function icons(page) {
  const layers = ['background','foreground'].map(name =>
    'data:image/png;base64,'+readFileSync('harmony/AppScope/resources/base/media/crest_'+name+'.png').toString('base64'))
  const sizes = [16,32,48,64,128,256]
  const header = Buffer.alloc(6+16*sizes.length)
  header.writeUInt16LE(1,2)
  header.writeUInt16LE(sizes.length,4)
  const pngs = []
  let offset = header.length
  for (const [i,size] of sizes.entries()) {
    const data = await page.evaluate(async ({layers,size})=>{
      const canvas = document.createElement('canvas')
      canvas.width = canvas.height = size
      const ctx = canvas.getContext('2d')
      for (const layer of layers) {
        const image = new Image()
        image.src = layer
        await image.decode()
        ctx.drawImage(image,0,0,size,size)
      }
      return canvas.toDataURL().split(',')[1]
    },{layers,size})
    const png = Buffer.from(data,'base64')
    const pos = 6+16*i
    header[pos] = header[pos+1] = size%256
    header.writeUInt16LE(1,pos+4)
    header.writeUInt16LE(32,pos+6)
    header.writeUInt32LE(png.length,pos+8)
    header.writeUInt32LE(offset,pos+12)
    offset += png.length
    pngs.push(png)
  }
  writeFileSync(join(work,'OH-Game.ico'),Buffer.concat([header,...pngs]))
  return pngs.at(-1)
}

function debian(icon) {
  const put = (path,contents) => {
    const target = join(work,'package',path)
    mkdirSync(dirname(target),{recursive:true,mode:0o755})
    writeFileSync(target,contents,{mode:0o644})
  }
  put('DEBIAN/control',`Package: oh-game
Version: ${version}
Architecture: all
Section: games
Priority: optional
Maintainer: winson-AI <winson-AI@users.noreply.github.com>
Depends: xdg-utils
Recommends: www-browser
Homepage: https://github.com/winson-AI/OH-Game
Description: OH-Game offline arena
 Play or watch AI matches locally in your default graphical web browser.
`)
  put('usr/share/oh-game/index.html',readFileSync(html))
  put('usr/share/icons/hicolor/256x256/apps/oh-game.png',icon)
  put('usr/share/applications/oh-game.desktop',`[Desktop Entry]
Type=Application
Name=OH-Game
Name[zh_CN]=云阙战纪
Exec=xdg-open /usr/share/oh-game/index.html
Icon=oh-game
Terminal=false
Categories=Game;StrategyGame;
`)
  run('dpkg-deb','--root-owner-group','-Zgzip','--build','package',prefix+'-linux-all.deb')
}

try {
  const browser = await chromium.launch({executablePath:process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH})
  let icon
  try {
    await checkGame(await browser.newPage())
    icon = await icons(await browser.newPage())
  } finally { await browser.close() }
  copyFileSync(html,join(work,'OH-Game.html'))
  copyFileSync('desktop/windows.nsi',join(work,'windows.nsi'))
  run('makensis','-V2','-DVERSION='+version,'windows.nsi')
  copyFileSync(join(work,'OH-Game-setup.exe'),prefix+'-windows-setup.exe')
  debian(icon)
} finally { rmSync(work,{recursive:true,force:true}) }
