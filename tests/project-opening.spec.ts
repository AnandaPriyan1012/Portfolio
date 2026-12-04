import { expect, test, type Page } from '@playwright/test'

async function home(page: Page) {
  await page.goto('/', { waitUntil: 'domcontentloaded' })
  const hero = page.locator('.cast-opening')
  await expect(hero.getByRole('heading', { level: 1 })).toHaveText(/Ananda\s+Priyan/i)
  await expect(page.locator('.state-opening')).toHaveCount(0)
  if (process.env.AP_EXPECT_BUNDLE) {
    await expect(page.locator('script[type="module"]').first()).toHaveAttribute('src', `/assets/${process.env.AP_EXPECT_BUNDLE}`)
  }
  return {
    hero,
    group: hero.getByRole('group', { name: 'Sculpture finish' }),
    selected: hero.locator('a[href="#home-work-proof-title"]'),
    films: hero.locator('a[href="/studio"]'),
    nav: page.getByRole('navigation', { name: 'Main navigation' }),
  }
}

const finishes = ['Palladium', 'Champagne', 'Graphite'] as const

test('Home introduces Ananda, the sculpture and native destinations without loading films', async ({ page }) => {
  const requestedMedia: string[] = []
  page.on('request', req => {
    if (req.resourceType() === 'media' || /\.(?:mp4|webm)(?:[?#]|$)/i.test(req.url())) requestedMedia.push(req.url())
  })
  const { hero, group, selected, films, nav } = await home(page)
  await expect(hero.locator('.cast-form')).toBeVisible()
  await expect(group.getByRole('button')).toHaveCount(3)
  await expect(group.getByRole('button', { pressed: true })).toHaveCount(1)
  await expect(group.getByRole('button', { name: /palladium/i })).toHaveAttribute('aria-pressed', 'true')
  await expect(films).toBeVisible()
  await expect(selected).toBeVisible()
  await expect(nav).toBeVisible()
  for (const href of ['/work', '/studio', '/about', '/about#contact']) {
    await expect(nav.locator(`a[href="${href}"]`)).toBeVisible()
  }
  await expect(hero.locator('video[autoplay],audio[autoplay],iframe')).toHaveCount(0)
  expect(requestedMedia).toEqual([])
})

test('native keyboard navigation selects each finish, then follows the catalogue anchor', async ({ page }) => {
  const { group, selected, hero } = await home(page)
  await group.getByRole('button', { name: /palladium/i }).focus()
  for (const [key, finish] of [['ArrowRight', 'Champagne'], ['End', 'Graphite'], ['Home', 'Palladium'], ['ArrowLeft', 'Graphite']]) {
    await page.keyboard.press(key)
    const active = group.getByRole('button', { name: new RegExp(finish, 'i') })
    await expect(active).toBeFocused()
    await expect(active).toHaveAttribute('aria-pressed', 'true')
    await expect(group.getByRole('button', { pressed: true })).toHaveCount(1)
    await expect(hero.locator('.cast-form')).toHaveAttribute('data-finish', finish.toLowerCase())
  }
  await selected.focus()
  await page.keyboard.press('Enter')
  await expect(page).toHaveURL(/\/#home-work-proof-title$/)
  await expect(page.locator('#home-work-proof-title')).toBeInViewport()
  for (const href of ['/projects/cirs', '/projects/community', '/projects/accuflow']) {
    await expect(page.locator(`.home-work-proof a[href="${href}"]`).first()).toBeVisible()
  }
})

test('the film link supports opening a new tab and returns focus to its origin after Back', async ({ page }) => {
  const { films } = await home(page)
  const [tab] = await Promise.all([page.context().waitForEvent('page'), films.click({ modifiers: ['Control'] })])
  await expect(tab).toHaveURL(url => url.pathname === '/studio')
  await expect(page).toHaveURL(url => url.pathname === '/' && !url.hash)
  await tab.close()
  await films.focus()
  await page.keyboard.press('Enter')
  await expect(page).toHaveURL(url => url.pathname === '/studio')
  await expect(page.locator('.state-opening')).toHaveCount(0)
  await page.goBack()
  await expect(page).toHaveURL(url => url.pathname === '/')
  await expect(page.locator('.state-opening')).toHaveCount(0)
  await expect(films).toBeFocused()
})

for (const viewport of [{ width: 320, height: 568 }, { width: 390, height: 844 }]) {
  test(`at ${viewport.width}px the sculpture controls and native page menu are touch accessible`, async ({ browser, baseURL }) => {
    const context = await browser.newContext({ baseURL, viewport, isMobile: true, hasTouch: true, reducedMotion: 'reduce' })
    try {
      const page = await context.newPage()
      const { group, selected, films, nav } = await home(page)
      for (const finish of finishes) {
        const button = group.getByRole('button', { name: new RegExp(finish, 'i') })
        await button.tap()
        await expect(button).toHaveAttribute('aria-pressed', 'true')
        for (const control of [button, selected, films]) {
          const box = (await control.boundingBox())!
          expect(box.width).toBeGreaterThanOrEqual(44)
          expect(box.height).toBeGreaterThanOrEqual(44)
        }
      }
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(viewport.width)
      await page.getByRole('button', { name: 'Open menu' }).tap()
      await expect(nav).toBeVisible()
      await nav.locator('a[href="/studio"]').tap()
      await expect(page).toHaveURL(url => url.pathname === '/studio')
      await expect(page.locator('.state-opening')).toHaveCount(0)
    } finally { await context.close() }
  })
}

test('forced colors exposes the active finish and native keyboard focus', async ({ page }) => {
  await page.emulateMedia({ forcedColors: 'active', reducedMotion: 'reduce' })
  const { group, films } = await home(page)
  const graphite = group.getByRole('button', { name: /graphite/i })
  await graphite.focus()
  await page.keyboard.press('Enter')
  await expect(graphite).toHaveAttribute('aria-pressed', 'true')
  await expect(graphite).toBeFocused()
  await expect(graphite).toHaveCSS('outline-style', /solid|auto/)
  await films.focus()
  await expect(films).toBeFocused()
  await expect(films).toHaveCSS('outline-style', /solid|auto/)
})
