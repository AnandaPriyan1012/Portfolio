import { expect, test, type Locator, type Page } from '@playwright/test'

const finishes = ['Palladium', 'Champagne', 'Graphite'] as const

async function openHome(page: Page, options: { reduced?: boolean; disabled?: boolean } = {}) {
  await page.emulateMedia({ reducedMotion: options.reduced ? 'reduce' : 'no-preference' })
  await page.addInitScript(({ disabled }) => {
    localStorage.setItem('ap-motion', disabled ? 'off' : 'on')
    Object.defineProperty(navigator, 'deviceMemory', { configurable: true, value: 8 })
    Object.defineProperty(navigator, 'hardwareConcurrency', { configurable: true, value: 8 })
  }, options)
  await page.goto('/', { waitUntil: 'domcontentloaded' })
  const hero = page.locator('.cast-opening')
  await expect(hero.getByRole('heading', { level: 1 })).toBeVisible()
  // Test the sculpture independently of the AP signature timing. The normal
  // keyboard Skip path is intentionally available even on a busy device.
  if (await page.locator('.state-opening').count()) await page.keyboard.press('Escape')
  await expect(page.locator('.state-opening')).toHaveCount(0, { timeout: 12000 })
  return { hero, form: hero.locator('.cast-form'), controls: hero.getByRole('group', { name: 'Sculpture finish' }) }
}

async function takeSurface(form: Locator) {
  // Capture the composited surface. Direct reads of a non-preserved WebGL
  // buffer outside the render callback can correctly return transparent black.
  return (await form.screenshot({ animations: 'allow' })).toString('base64')
}

async function compare(page: Page, first: string, second: string) {
  return page.evaluate(async ([a, b]) => {
    async function pixels(source: string) {
      const frame = new Image()
      frame.src = `data:image/png;base64,${source}`
      await frame.decode()
      const sample = document.createElement('canvas')
      sample.width = 128
      sample.height = 128
      const ctx = sample.getContext('2d')!
      ctx.drawImage(frame, 0, 0, 128, 128)
      return ctx.getImageData(0, 0, 128, 128).data
    }
    const [left, right] = await Promise.all([pixels(a), pixels(b)])
    let altered = 0, bright = 0
    for (let i = 0; i < left.length; i += 4) {
      if (Math.max(left[i], left[i + 1], left[i + 2]) > 155) bright++
      if ([0, 1, 2].reduce((v, j) => v + Math.abs(left[i + j] - right[i + j]), 0) > 18) altered++
    }
    return { distinct: altered / (left.length / 4), highlights: bright / (left.length / 4) }
  }, [first, second])
}

test('the GPU draws an indexed 3D surface and all three metallic finishes change the visible material', async ({ page }) => {
  test.slow() // Software WebGL can take longer on shared CI runners.
  // The probe observes actual draws, including easing of the two finish
  // uniforms. It does not create graphics or substitute the production shader.
  await page.addInitScript(() => {
    const gl = WebGLRenderingContext.prototype
    const draws = { triangles: 0, finishBlend: false }
    Object.defineProperty(window, '__galleryDraws', { value: draws })
    const draw = gl.drawElements
    gl.drawElements = function(mode, count, type, offset) {
      if (this.canvas instanceof HTMLCanvasElement && this.canvas.closest('.cast-form') && mode === this.TRIANGLES) {
        draws.triangles = Math.max(draws.triangles, count / 3)
        const program = this.getParameter(this.CURRENT_PROGRAM) as WebGLProgram | null
        const metal = program && this.getUniformLocation(program, 'uMetal')
        if (program && metal && !draws.finishBlend) {
          const amounts = this.getUniform(program, metal) as Float32Array
          draws.finishBlend ||= amounts.some(v => v > .04 && v < .96)
        }
      }
      draw.call(this, mode, count, type, offset)
    }
  })
  const { form, controls } = await openHome(page)
  await expect(form).toHaveAttribute('data-renderer', 'webgl', { timeout: 10000 })
  const samples: string[] = []
  for (const finish of finishes) {
    await controls.getByRole('button', { name: new RegExp(finish, 'i') }).click()
    await expect(form).toHaveAttribute('data-finish', finish.toLowerCase())
    // Allow the eased colour to settle before comparing the final finishes.
    await page.waitForTimeout(900)
    samples.push(await takeSurface(form))
  }
  for (const [i, j] of [[0, 1], [0, 2], [1, 2]]) {
    const { highlights, distinct } = await compare(page, samples[i], samples[j])
    expect(highlights, 'the visible object has studio lighting and a visible silhouette').toBeGreaterThan(.01)
    expect(distinct, `${finishes[i]} and ${finishes[j]} change the artwork itself`).toBeGreaterThan(.02)
  }
  const rotate = page.getByRole('button', { name: 'Rotate sculpture', exact: true })
  await expect(rotate).toHaveAttribute('aria-pressed', 'false')
  await rotate.focus()
  await page.keyboard.press('Space')
  await expect(rotate).toHaveAttribute('aria-pressed', 'true')
  await expect.poll(async () => (await compare(page, samples[2], await takeSurface(form))).distinct,
    { message: 'the turntable changes the silhouette while the Graphite finish remains selected', timeout: 10000 }
  ).toBeGreaterThan(.04)
  await page.keyboard.press('Space')
  await expect(rotate).toHaveAttribute('aria-pressed', 'false')
  const drew = await page.evaluate(() => (window as Window & { __galleryDraws: { triangles: number; finishBlend: boolean } }).__galleryDraws)
  expect(drew.triangles).toBeGreaterThan(1000)
  expect(drew.finishBlend, 'finish changes pass through intermediate values on the mesh').toBe(true)
})

for (const mode of ['reduced', 'manual off'] as const) {
  test(`${mode} uses a static rendition and still supports material selection and navigation`, async ({ page }) => {
    const { form, controls, hero } = await openHome(page, { reduced: mode === 'reduced', disabled: mode === 'manual off' })
    await expect(form).toHaveAttribute('data-renderer', 'poster')
    await expect(hero.getByRole('button', { name: 'Rotate sculpture' })).toHaveCount(0)
    const poster = form.locator('img')
    expect(await poster.evaluate(async (img: HTMLImageElement) => {
      await img.decode()
      return img.naturalWidth
    })).toBeGreaterThan(450)
    const still = await takeSurface(form)
    const bounds = (await form.boundingBox())!
    await page.mouse.move(bounds.x + bounds.width * .4, bounds.y + bounds.height * .45)
    await page.mouse.move(1, 1)
    await page.waitForTimeout(200)
    expect((await compare(page, still, await takeSurface(form))).distinct).toBeLessThan(.003)
    await controls.getByRole('button', { name: /graphite/i }).click()
    await expect(form).toHaveAttribute('data-finish', 'graphite')
    expect((await compare(page, still, await takeSurface(form))).distinct).toBeGreaterThan(.02)
    await hero.locator('a[href="/studio"]').click()
    await expect(page).toHaveURL(url => url.pathname === '/studio')
  })
}

test('without WebGL the hero retains a decoded sculpture, finish controls and genuine work', async ({ page }) => {
  await page.addInitScript(() => {
    const proto = HTMLCanvasElement.prototype, native = proto.getContext
    Object.defineProperty(proto, 'getContext', { configurable: true, value: function(this: HTMLCanvasElement, type: string, ...options: unknown[]) {
      return type.includes('webgl') ? null : Reflect.apply(native, this, [type, ...options])
    } })
  })
  const { form, controls, hero } = await openHome(page)
  await expect(form).toHaveAttribute('data-renderer', 'poster')
  await expect(hero.getByRole('button', { name: 'Rotate sculpture' })).toHaveCount(0)
  expect(await form.locator('img').evaluate(async (img: HTMLImageElement) => {
    await img.decode()
    return img.naturalWidth
  })).toBeGreaterThan(450)
  await controls.getByRole('button', { name: /champagne/i }).click()
  await expect(form).toHaveAttribute('data-finish', 'champagne')
  await hero.locator('a[href="#home-work-proof-title"]').click()
  await expect(page.locator('#home-work-proof-title')).toBeInViewport()
})
