import { expect, test } from '@playwright/test'

// Exercise the real software driver independently of the installation
// benchmark, including on developers' machines with a hardware GPU.
test.use({
  launchOptions: {
    executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH,
    args: ['--disable-gpu', '--enable-unsafe-swiftshader']
  },
  viewport: { width: 1280, height: 720 }
})

for (const size of [1,3,5,10]) for (const unavailable of size===10?[false,true]:[false]) {
  test(`${size}v${size} software 3D with WebAssembly ${unavailable ? 'blocked' : 'enabled'}`, async ({ page }) => {
    const errors: string[] = []
    page.on('pageerror', error => errors.push(error.message))
    await page.addInitScript(block => {
      if (block) {
        WebAssembly.Module = new Proxy(WebAssembly.Module, {
          construct() { throw new WebAssembly.CompileError('blocked by policy') }
        })
        return
      }
      // Count the triangles submitted by animated GLBs and the changing
      // upper body poses. No substitution for any actual draw operation.
      const original = WebAssembly.Instance
      const getContext = HTMLCanvasElement.prototype.getContext
      HTMLCanvasElement.prototype.getContext = new Proxy(getContext, {
        apply(fn, canvas, args) {
          const ctx = Reflect.apply(fn, canvas, args)
          if (canvas.classList.contains('arena-3d') && args[0] === 'webgl2')
            document.addEventListener('release-gl', () => ctx.getExtension('WEBGL_lose_context').loseContext(), { once: true })
          return ctx
        }
      })
      WebAssembly.Instance = new Proxy(original, {
        construct(target, args) {
          const instance = Reflect.construct(target, args)
          const { memory, skin } = instance.exports
          if (!skin) return instance
          const poses = new Set<string>()
          return { exports: { ...instance.exports, skin(...params: number[]) {
            const result = skin(...params)
            if (params[3] > 3000 && poses.size < 32) {
              const bone = new Float32Array(memory.buffer, params[4], 16)
              poses.add(Array.from(bone).join(','))
              document.body.dataset.poses = String(poses.size)
            }
            return result
          } } }
        }
      })
    }, unavailable)
    await page.goto('/')
    for (const selector of ['.mode',`[data-size="${size}"]`,'[data-spectator=false]','.confirm-mode','.start'])
      await page.locator(selector).click()
    const canvas = page.locator('canvas.arena-3d')
    const scene = page.locator('.scene')
    await expect(scene).toHaveAttribute('data-engine','3d')
    await expect(canvas).toBeVisible()
    if (unavailable) {
      await expect(canvas).not.toHaveAttribute('data-backend','wasm')
      expect(await canvas.evaluate((c: HTMLCanvasElement) => !!c.getContext('webgl2'))).toBe(true)
    } else {
      await expect(canvas).toHaveAttribute('data-backend','wasm')
      // In a duel only one rig is initially visible. Exercise its walk
      // animation instead of counting idle poses from a crowd at spawn.
      await page.keyboard.down('d')
      try {
        await expect.poll(async () => Number(await page.locator('body').getAttribute('data-poses'))).toBeGreaterThan(20)
      } finally {await page.keyboard.up('d')}
      const checksum = () => canvas.evaluate((c: HTMLCanvasElement) => {
        const ctx = c.getContext('2d')!
        const data = ctx.getImageData(0,0,c.width,c.height).data
        let sum = 0
        for (let i=0;i<data.length;i+=64) sum += data[i]+data[i+1]+data[i+2]
        return sum
      })
      const before = await checksum()
      expect(before).toBeGreaterThan(0)
      await page.evaluate(() => document.dispatchEvent(new Event('release-gl')))
      await page.keyboard.press('r')
      await expect(page.locator('.spell b').nth(2)).not.toBeEmpty()
      await expect.poll(checksum).not.toBe(before)
      await expect(canvas).toHaveAttribute('data-backend','wasm')
      await page.setViewportSize({width: 960,height: 640})
      await expect(canvas).toHaveAttribute('width','960')
      await expect(canvas).toHaveAttribute('height','640')
    }
    for (const view of ['close','2d','3d']) {
      await page.keyboard.press('Escape')
      await page.locator(`[data-engine-choice="${view}"]`).click()
      await page.locator('.continue').click()
      await expect(canvas).toHaveCount(view==='2d'?0:1)
      await expect(scene).toHaveAttribute('data-engine',view==='2d'?'2d':'3d')
      if (view!=='2d'&&!unavailable) await expect(canvas).toHaveAttribute('data-backend','wasm')
    }
    await page.keyboard.press('j')
    await page.keyboard.press('k')
    await expect(scene).toHaveAttribute('data-engine','3d')
    expect(errors).toEqual([])
  })
}
