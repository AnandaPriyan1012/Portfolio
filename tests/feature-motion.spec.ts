import { expect, test, type Locator, type Page } from '@playwright/test'

const features = [
  { id: 'vantara', name: 'Vantara', href: '/studio#vantara' },
  { id: 'cirs', name: 'CIRS', href: '/projects/cirs' },
  { id: 'community', name: 'Vallalar', href: '/projects/community' },
] as const

async function openHome(page: Page, motion: 'reduce' | 'no-preference') {
  await page.emulateMedia({ reducedMotion: motion })
  await page.addInitScript(() => {
    localStorage.setItem('ap-motion', 'on')
    Object.defineProperty(navigator, 'deviceMemory', { configurable: true, get: () => 8 })
    Object.defineProperty(navigator, 'hardwareConcurrency', { configurable: true, get: () => 8 })
  })
  await page.goto('/')
  await page.locator('.state-opening').waitFor({ state: 'detached' })
  await page.evaluate(() => document.fonts.ready)
  return {
    stage: page.locator('.feature-stage'),
    sculpture: page.locator('.feature-sculpture'),
    toggle: page.getByRole('button', { name: 'Particle view', exact: true }),
    picker: page.getByRole('group', { name: 'Featured projects' }),
  }
}

// The alpha distribution measures the geometry of the sculpture independently of
// the project photograph, heading and browser compositor behind the transparent canvas.
async function silhouette(surface: Locator) {
  return surface.evaluate((node: HTMLCanvasElement) => {
    const copy = document.createElement('canvas')
    copy.width = 64
    copy.height = 40
    const ctx = copy.getContext('2d')!
    ctx.drawImage(node, 0, 0, copy.width, copy.height)
    const pixels = ctx.getImageData(0, 0, copy.width, copy.height).data
    return Array.from({ length: copy.width * copy.height }, (_, i) => pixels[4 * i + 3])
  })
}

function shapeDistance(a: number[], b: number[]) {
  const sumA = a.reduce((sum, n) => sum + n, 0)
  const sumB = b.reduce((sum, n) => sum + n, 0)
  expect(Math.min(sumA, sumB), 'both sculptures paint substantial visible particles').toBeGreaterThan(2000)
  return a.reduce((distance, n, i) => distance + Math.abs(n / sumA - b[i] / sumB), 0)
}

// Decode actual browser screenshots. This includes CSS masking and SVG displacement
// that a direct read of the original <img> would miss.
async function changedPixels(page: Page, base: Buffer, next: Buffer) {
  return page.evaluate(async ([left, right]) => {
    async function decode(source: string) {
      const image = new Image()
      image.src = `data:image/png;base64,${source}`
      await image.decode()
      const copy = document.createElement('canvas')
      copy.width = image.naturalWidth
      copy.height = image.naturalHeight
      const ctx = copy.getContext('2d')!
      ctx.drawImage(image, 0, 0)
      return ctx.getImageData(0, 0, copy.width, copy.height).data
    }
    const [a, b] = await Promise.all([decode(left), decode(right)])
    let changed = 0
    for (let i = 0; i < a.length; i += 4) {
      const difference = Math.abs(a[i] - b[i]) + Math.abs(a[i + 1] - b[i + 1]) + Math.abs(a[i + 2] - b[i + 2])
      if (difference > 18) changed++
    }
    return changed / (a.length / 4)
  }, [base.toString('base64'), next.toString('base64')])
}

test('particle view renders distinct reel, laptop and open-book silhouettes and handles an interrupted keyboard selection', async ({ page }) => {
  const { stage, toggle, picker, sculpture } = await openHome(page, 'no-preference')
  await toggle.focus()
  await page.keyboard.press('Space')
  await expect(toggle).toHaveAttribute('aria-pressed', 'true')
  const canvas = sculpture.locator('.feature-sculpture-canvas')
  const shapes: number[][] = []
  for (const feature of features) {
    await picker.getByRole('button', { name: feature.name, exact: true }).click()
    await expect(sculpture).toHaveAttribute('data-sculpture-state', 'sculpture')
    await expect(stage.getByRole('link')).toHaveAttribute('href', feature.href)
    shapes.push(await silhouette(canvas))
  }
  for (const [i, j] of [[0, 1], [1, 2], [2, 0]]) {
    expect(shapeDistance(shapes[i], shapes[j]), `${features[i].name} and ${features[j].name} must have different drawn geometry`).toBeGreaterThan(.16)
  }

  await page.keyboard.press('Home')
  await expect(sculpture).toHaveAttribute('data-sculpture-state', 'transition')
  await page.keyboard.press('ArrowRight')
  await expect(picker.getByRole('button', { name: 'CIRS', exact: true })).toBeFocused()
  await expect(sculpture).toHaveAttribute('data-sculpture-state', 'sculpture')
  const final = await silhouette(canvas)
  expect(shapeDistance(final, shapes[1])).toBeLessThan(shapeDistance(final, shapes[0]))
  await stage.getByRole('link').focus()
  await page.keyboard.press('Enter')
  await expect(page).toHaveURL(url => url.pathname === '/projects/cirs')
})

test('reduced motion paints a static sculpture and keeps the original film and project links usable', async ({ page }) => {
  const { toggle, stage, picker, sculpture } = await openHome(page, 'reduce')
  const states = await sculpture.evaluateHandle(node => {
    const seen: string[] = []
    new MutationObserver(() => seen.push(node.getAttribute('data-sculpture-state') || '')).observe(node, { attributes: true, attributeFilter: ['data-sculpture-state'] })
    return seen
  })
  await toggle.click()
  const canvas = sculpture.locator('.feature-sculpture-canvas')
  await expect(sculpture).toHaveAttribute('data-sculpture-state', 'sculpture')
  const film = await silhouette(canvas)
  const area = (await stage.boundingBox())!
  await page.mouse.move(area.x + area.width * .22, area.y + area.height * .38)
  await page.mouse.move(area.x + area.width * .72, area.y + area.height * .52, { steps: 10 })
  expect(await silhouette(canvas)).toEqual(film)
  await picker.getByRole('button', { name: 'CIRS', exact: true }).click()
  await expect.poll(async () => shapeDistance(film, await silhouette(canvas))).toBeGreaterThan(.16)
  await toggle.click()
  await expect(sculpture).toHaveAttribute('data-sculpture-state', 'photo')
  await expect(stage.locator('.feature-proof-wide')).toBeVisible()
  await expect(stage.locator('[data-feature-print="revealing"], [data-feature-ripple], .feature-rift-half')).toHaveCount(0)
  expect(await states.jsonValue()).not.toContain('transition')
  await stage.getByRole('link').click()
  await expect(page).toHaveURL(url => url.pathname === '/projects/cirs')
})

test('the original film photograph resolves from printed dots, refracts near the pointer and returns to its original pixels', async ({ page }) => {
  const { stage } = await openHome(page, 'no-preference')
  const still = stage.locator('.feature-film-still').first()
  await expect(still).toHaveAttribute('data-feature-print', 'revealing')
  const print = await still.evaluateHandle(image => {
    const animation = image.getAnimations().find(item => (item.effect as KeyframeEffect).getKeyframes().some(frame => '--feature-dot-radius' in frame))
    if (!animation) throw new Error('The genuine film image did not start its print reveal')
    animation.pause()
    animation.currentTime = 130
    return animation
  })
  const bounds = (await still.boundingBox())!
  const x = Math.round(bounds.x + bounds.width * .42), y = Math.round(bounds.y + bounds.height * .48)
  // Sample the wave to the left of its centre so the glass arrow itself
  // never contributes to the pixel difference.
  const clip = { x: x - 82, y: y - 36, width: 68, height: 72 }
  const sample = () => page.screenshot({ clip, animations: 'allow' })
  const dots = await sample()
  await print.evaluate(animation => animation.play())
  await expect(still).not.toHaveAttribute('data-feature-print', 'revealing')
  const original = await sample()
  expect(await changedPixels(page, dots, original), 'the halftone reveal must resolve actual image detail').toBeGreaterThan(.15)

  await page.mouse.move(x, y)
  await expect(still).toHaveAttribute('data-feature-ripple', 'active')
  await page.waitForFunction(() => Number(document.querySelector('.feature-art feDisplacementMap')?.getAttribute('scale')) > 4)
  const wet = await sample()
  expect(await changedPixels(page, original, wet), 'pointer refraction must displace a visible patch of the actual photograph').toBeGreaterThan(.025)
  await expect(still).not.toHaveAttribute('data-feature-ripple', 'active')
  const dry = await sample()
  expect(await changedPixels(page, original, dry), 'the source photograph returns when the ripple drains').toBeLessThan(.01)
})

test('photo-mode project selection opens the outgoing film in two moving halves and settles on the actual school captures', async ({ page }) => {
  const { stage, sculpture, picker } = await openHome(page, 'no-preference')
  await expect(sculpture).toHaveAttribute('data-sculpture-state', 'photo')
  // Observe before the action. A slow test worker can resume after the halves
  // have already parted, even while the project is still transitioning.
  const measured = await sculpture.evaluateHandle(node => {
    const sample = { sawFilm: false, finished: false, maxGap: 0 }
    const observer = new MutationObserver(() => {
      const halves = [...node.querySelectorAll<HTMLElement>('.feature-rift-half')]
      if (halves.length === 2 && halves.every(half => half.querySelector('[data-feature="vantara"] img.feature-film-still'))) {
        sample.sawFilm = true
        if (halves.every(half => Number(getComputedStyle(half).opacity) > .05)) {
          const centres = halves.map(half => {
            const bounds = half.getBoundingClientRect()
            return (bounds.left + bounds.right) / 2
          })
          sample.maxGap = Math.max(sample.maxGap, Math.abs(centres[1] - centres[0]))
        }
      } else if (sample.sawFilm && node.getAttribute('data-sculpture-state') === 'photo') {
        sample.finished = true
        observer.disconnect()
      }
    })
    observer.observe(node, { childList: true, subtree: true, attributes: true, attributeFilter: ['style', 'data-sculpture-state'] })
    return sample
  })
  await picker.getByRole('button', { name: 'CIRS', exact: true }).click()
  await expect.poll(() => measured.evaluate(sample => sample.finished)).toBe(true)
  const { maxGap, sawFilm } = await measured.jsonValue()
  expect(sawFilm, 'both split surfaces contain the original film still').toBe(true)
  expect(maxGap, 'the visible outgoing halves must move apart across the screen').toBeGreaterThan(60)
  await expect(sculpture).toHaveAttribute('data-sculpture-state', 'photo')
  await expect(stage.locator('.feature-rift-half')).toHaveCount(0)
  const wide = stage.locator('.feature-proof-wide')
  await expect(wide).toBeVisible()
  expect(await wide.evaluate(async (image: HTMLImageElement) => {
    await image.decode()
    return new URL(image.currentSrc).pathname
  })).toBe('/media/atlas-cirs-home-desktop.webp')
  await expect(stage.getByRole('link')).toHaveAttribute('href', '/projects/cirs')
})
