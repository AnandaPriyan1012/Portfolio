import { test, expect, type Page } from '@playwright/test'

const features = [
  { id: 'vantara', title: 'Vantara', action: 'View film', href: '/studio#vantara' },
  { id: 'cirs', title: 'CIRS', action: 'Explore website', href: '/projects/cirs' },
  { id: 'community', title: 'Vallalar', action: 'Explore project', href: '/projects/community' },
] as const

function controls(page: Page) {
  const hero = page.locator('[data-feature-hero]')
  return {
    hero,
    choices: hero.getByRole('group', { name: 'Featured projects' }),
    primary: hero.locator('[data-feature-link]'),
    navigation: page.getByRole('navigation', { name: 'Main navigation' }),
  }
}

async function openingFinished(page: Page) {
  await expect(page.locator('.state-opening')).toHaveCount(0)
  await expect(page.locator('html')).not.toHaveAttribute('data-opening', 'active')
}

async function visitHome(page: Page) {
  await page.goto('/', { waitUntil: 'domcontentloaded' })
  await expect(controls(page).hero).toBeVisible()
  await openingFinished(page)
  if (process.env.AP_EXPECT_BUNDLE) {
    await expect(page.locator('script[type="module"]').first()).toHaveAttribute('src', `/assets/${process.env.AP_EXPECT_BUNDLE}`)
  }
}

async function expectSelection(page: Page, feature: typeof features[number]) {
  const { hero, choices, primary } = controls(page)
  await expect(choices.getByRole('button', { pressed: true })).toHaveCount(1)
  await expect(choices.getByRole('button', { name: feature.title, exact: true })).toHaveAttribute('aria-pressed', 'true')
  await expect(hero).toHaveAttribute('data-feature', feature.id)
  await expect(hero.getByRole('heading', { level: 1 })).toHaveText(new RegExp(feature.title, 'i'))
  await expect(primary).toHaveCount(1)
  await expect(primary).toHaveAccessibleName(new RegExp(feature.action, 'i'))
  await expect(primary).toHaveAttribute('href', feature.href)
}

test('the homepage opens on Vantara, with genuine media, one destination and no automatic advance or playback', async ({ page }) => {
  const movieRequests: string[] = []
  page.on('request', request => {
    if (request.resourceType() === 'media' || /\.(?:mp4|webm)(?:[?#]|$)/i.test(request.url())) movieRequests.push(request.url())
  })
  await page.clock.install()
  await visitHome(page)
  const { hero, choices, navigation } = controls(page)
  await expect(choices.getByRole('button')).toHaveCount(features.length)
  await expect(hero.getByRole('link')).toHaveCount(1)
  await expectSelection(page, features[0])
  const filmStill = hero.locator('#feature-stage > .feature-art img').first()
  await filmStill.evaluate(image => (image as HTMLImageElement).decode())
  expect(await filmStill.evaluate(image => (image as HTMLImageElement).currentSrc)).toMatch(/vantara.*\.(?:webp|jpg)/)
  await expect(navigation).toBeVisible()
  for (const href of ['/work', '/studio', '/about', '/about#contact']) {
    await expect(navigation.locator(`a[href="${href}"]`)).toBeVisible()
  }
  await expect(hero.locator('video[autoplay], audio[autoplay], iframe')).toHaveCount(0)
  await page.clock.fastForward('02:00')
  await expectSelection(page, features[0])
  expect(movieRequests).toEqual([])
})

test('keyboard selection updates the primary link, and each project returns to that exact feature', async ({ page }) => {
  await visitHome(page)
  const { hero, choices, primary } = controls(page)
  const first = choices.getByRole('button', { name: 'Vantara', exact: true })
  await first.focus()
  for (const [key, feature] of [['ArrowRight', features[1]], ['End', features[2]], ['Home', features[0]], ['ArrowLeft', features[2]]] as const) {
    await page.keyboard.press(key)
    await expectSelection(page, feature)
    await expect(choices.getByRole('button', { name: feature.title, exact: true })).toBeFocused()
  }
  for (const [index, feature] of features.entries()) {
    const choice = choices.getByRole('button', { name: feature.title, exact: true })
    await choice.focus()
    await page.keyboard.press(index === 1 ? 'Space' : 'Enter')
    await expectSelection(page, feature)
    if (feature.id !== 'vantara') {
      const images = await hero.locator('#feature-stage > .feature-art img').evaluateAll(async nodes =>
        Promise.all(nodes.map(async node => {
          const image = node as HTMLImageElement
          await image.decode()
          return new URL(image.currentSrc).pathname
        })))
      const sources = feature.id === 'cirs'
        ? ['/media/atlas-cirs-home-desktop.webp', '/media/atlas-cirs-admissions-mobile.webp']
        : ['/media/vallalar-language-en-mobile.webp', '/media/vallalar-language-ta-mobile.webp']
      expect(images).toEqual(sources)
    }
    await expect(page).toHaveURL(/\/$/)
    await primary.focus()
    await page.keyboard.press('Enter')
    await expect(page).toHaveURL(url => url.pathname + url.hash === feature.href)
    await openingFinished(page)
    if (feature.id === 'community') {
      await page.getByRole('button', { name: 'Back to portfolio', exact: true }).click()
    } else {
      await page.goBack()
    }
    await expect(page).toHaveURL(/\/$/)
    await openingFinished(page)
    await expectSelection(page, feature)
    await expect(primary).toBeFocused()
  }

  // A separately opened homepage starts with the film, independent of previous visits.
  const fresh = await page.context().newPage()
  await visitHome(fresh)
  await expectSelection(fresh, features[0])
  await fresh.close()
})

test('a modified feature link opens the actual destination in a separate tab', async ({ page }) => {
  await visitHome(page)
  const { choices, primary } = controls(page)
  await choices.getByRole('button', { name: 'CIRS', exact: true }).click()
  const [destination] = await Promise.all([
    page.context().waitForEvent('page'),
    primary.click({ modifiers: ['Control'] }),
  ])
  await expect(destination).toHaveURL(url => url.pathname === '/projects/cirs')
  await expect(page).toHaveURL(/\/$/)
  await expectSelection(page, features[1])
  await destination.close()
})

for (const viewport of [{ width: 320, height: 568 }, { width: 390, height: 844 }]) {
  test(`the ${viewport.width}px phone offers three usable feature buttons and native navigation`, async ({ browser, baseURL }) => {
    const context = await browser.newContext({ baseURL, viewport, hasTouch: true, isMobile: true, reducedMotion: 'reduce' })
    try {
      const page = await context.newPage()
      await visitHome(page)
      const { choices, primary, navigation } = controls(page)
      for (const feature of features) {
        const choice = choices.getByRole('button', { name: feature.title, exact: true })
        await choice.tap()
        await expectSelection(page, feature)
        for (const control of [choice, primary]) {
          const bounds = (await control.boundingBox())!
          expect(bounds.width).toBeGreaterThanOrEqual(44)
          expect(bounds.height).toBeGreaterThanOrEqual(44)
        }
        expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(viewport.width)
      }
      await page.getByRole('button', { name: 'Open menu' }).tap()
      await expect(navigation).toBeVisible()
      await navigation.getByRole('link', { name: 'Films', exact: true }).tap()
      await expect(page).toHaveURL(url => url.pathname === '/studio' && !url.hash)
      await openingFinished(page)
      await expect(page.getByRole('heading', { level: 1 })).toHaveText('Films')
    } finally {
      await context.close()
    }
  })
}

test('forced colors retains native keyboard focus and the selected project', async ({ page }) => {
  await page.emulateMedia({ forcedColors: 'active', reducedMotion: 'reduce' })
  await visitHome(page)
  const { choices, primary } = controls(page)
  const choice = choices.getByRole('button', { name: 'Vallalar', exact: true })
  await choice.focus()
  await page.keyboard.press('Enter')
  await expectSelection(page, features[2])
  await expect(choice).toBeFocused()
  await expect(choice).toHaveCSS('outline-style', 'solid')
  await primary.focus()
  await expect(primary).toBeFocused()
  await expect(primary).toHaveCSS('outline-style', 'solid')
})
