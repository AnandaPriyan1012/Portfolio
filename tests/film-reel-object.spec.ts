import { expect, test } from '@playwright/test'

test('the raised reels transport real frames through the aperture and cue the film', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await page.goto('/studio#vantara')
  await page.locator('.state-opening').waitFor({ state: 'detached' })
  const viewer = page.getByRole('region', { name: 'Frame viewer' })
  const deck = viewer.locator('.optical-machine')
  const wheel = viewer.getByRole('button', { name: 'Previous film frame' })
  const track = viewer.locator('.optical-frames')
  await wheel.scrollIntoViewIfNeeded()
  await expect(deck).toHaveCSS('transform-style', 'preserve-3d')
  const depth = await wheel.evaluate(node => {
    const plane = (selector: string) =>
      new DOMMatrixReadOnly(getComputedStyle(node.querySelector(selector)!).transform).m43
    return [plane('.optical-wheel-base'), plane('.optical-wound-film'), plane('.optical-wheel-face'), plane('.optical-hub')]
  })
  for (let i = 1; i < depth.length; i++) expect(depth[i]).toBeGreaterThan(depth[i - 1])

  // Swiping right on the feed reel advances. Its ordinary click would rewind.
  const bounds = (await wheel.boundingBox())!
  const x = bounds.x + bounds.width / 2
  const y = bounds.y + bounds.height / 2
  await page.mouse.move(x, y)
  await page.mouse.down()
  await page.mouse.move(x + 36, y, { steps: 6 })
  await page.mouse.up()
  await expect(viewer.getByRole('button', { name: 'Show Vantara at 01:16' })).toHaveAttribute('aria-pressed', 'true')
  await expect.poll(() => track.evaluate(node => {
    const travel = new DOMMatrixReadOnly(getComputedStyle(node).transform).m41
    return Math.round(travel / parseFloat(getComputedStyle(node).width) * 100)
  })).toBe(-100)
  await expect.poll(() => wheel.locator('.optical-spindle').evaluate(node =>
    new DOMMatrixReadOnly(getComputedStyle(node).transform).m11)).toBeLessThan(0)
  await expect(track).not.toHaveCSS('transition-duration', '0s')
  const opener = viewer.getByRole('button', { name: 'Open Vantara at 01:16' })
  await opener.press('Enter')
  const player = page.getByRole('dialog').locator('video')
  await expect.poll(() => player.evaluate(node => node.seeking ? -1 : node.currentTime)).toBeCloseTo(76, 1)
  await page.keyboard.press('Escape')
  await expect(opener).toBeFocused()
})

test.describe('touch reel with reduced motion', () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, reducedMotion: 'reduce' })

  test('advances in place and keeps the selected frame available to assistive technology', async ({ page }) => {
    await page.goto('/studio#cirs-website-launch')
    await page.locator('.state-opening').waitFor({ state: 'detached' })
    const viewer = page.getByRole('region', { name: 'Frame viewer' })
    await viewer.getByRole('button', { name: 'Next film frame' }).tap()
    const cue = viewer.getByRole('button', { name: 'Show CIRS website launch at 00:17' })
    await expect(cue).toHaveAttribute('aria-pressed', 'true')
    await expect(viewer.locator('[aria-live=polite]')).toContainText('CIRS website launch · 00:17')
    for (const selector of ['.optical-spindle', '.optical-frames', '.optical-film-path']) {
      await expect(viewer.locator(selector).first()).toHaveCSS('transition-duration', '0s')
    }
    await viewer.getByRole('button', { name: 'Previous film frame' }).press('Space')
    await expect(viewer.getByRole('button', { name: 'Show CIRS website launch at 00:05' })).toHaveAttribute('aria-pressed', 'true')
  })
})
