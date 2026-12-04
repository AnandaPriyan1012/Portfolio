import { expect, test, type Page } from "@playwright/test";

async function observe(page: Page, reduced = false) {
  await page.emulateMedia({ reducedMotion: reduced ? "reduce" : "no-preference" });
  await page.addInitScript(() => {
    Object.defineProperty(navigator, "hardwareConcurrency", { configurable: true, get: () => 8 });
    const samples: { route: string; opacity: number; title: boolean; blocksInput: boolean }[] = [];
    Object.assign(window, { gallerySamples: samples });
    let frame = 0;
    window.addEventListener("ap:openingchange", event => {
      cancelAnimationFrame(frame);
      if ((event as CustomEvent).detail.active) return;
      const until = performance.now() + 1100;
      function sample() {
        const veil = document.querySelector<HTMLElement>(".gallery-handoff");
        if (veil && !document.documentElement.dataset.opening) {
          samples.push({
            route: location.pathname,
            opacity: Number(getComputedStyle(veil).opacity),
            title: document.getAnimations().some(animation => animation.id === "gallery-type"),
            blocksInput: document.elementFromPoint(25, 25) === veil,
          });
        }
        if (performance.now() < until) frame = requestAnimationFrame(sample);
      }
      frame = requestAnimationFrame(sample);
    });
  });
}

function samples(page: Page, route: string) {
  return page.evaluate(path => (window as unknown as { gallerySamples: {
    route: string; opacity: number; title: boolean; blocksInput: boolean;
  }[] }).gallerySamples.filter(v => v.route === path), route);
}

test("the AP signature dissolves into the gallery, while Skip and keyboard navigation remain immediate", async ({ page }) => {
  await observe(page);
  await page.goto("/");
  await expect.poll(async () => (await samples(page, "/")).some(v => v.opacity > .04 && v.opacity < .96)).toBe(true);
  await expect.poll(async () => (await samples(page, "/")).some(v => v.title)).toBe(true);
  await expect(page.locator(".gallery-handoff")).toHaveCSS("opacity", "0");
  expect((await samples(page, "/")).every(v => !v.blocksInput)).toBe(true);

  const work = page.getByRole("navigation", { name: "Main navigation" }).getByRole("link", { name: "Work", exact: true });
  await work.focus();
  await page.keyboard.press("Enter");
  await expect(page.locator('.state-opening[data-route="/work"]')).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.locator(".state-opening")).toHaveCount(0);
  await expect.poll(async () => (await samples(page, "/work")).length).toBeGreaterThan(2);
  expect((await samples(page, "/work")).every(v => v.opacity === 0)).toBe(true);
});

test("a gallery plate develops on first sight and remains still when revisited", async ({ page }) => {
  await observe(page);
  await page.goto("/");
  await expect(page.locator("main")).toBeVisible();
  await expect.poll(async () => (await samples(page, "/")).some(v => v.title)).toBe(true);
  const plate = page.locator('.home-work-proof [data-gallery-enter="plate"]').last();
  const plays = await plate.evaluateHandle(element => {
    const log: Animation[] = [];
    const animate = element.animate.bind(element);
    element.animate = (...args) => {
      const effect = animate(...args);
      log.push(effect);
      return effect;
    };
    return log;
  });
  await plate.evaluate(n => n.scrollIntoView({ behavior: "instant", block: "center" }));
  await expect.poll(() => plays.evaluate(log => log.filter(a => a.id === "gallery-plate").length)).toBe(1);
  const frames = await plays.evaluate(async ([effect]) => {
    await effect.finished;
    return (effect.effect as KeyframeEffect).getKeyframes().map(frame => frame.clipPath);
  });
  expect(frames[0]).not.toEqual(frames.at(-1));
  await page.evaluate(() => scrollTo({ top: 0, behavior: "instant" }));
  await expect(plate).not.toBeInViewport();
  await plate.evaluate(n => n.scrollIntoView({ behavior: "instant", block: "center" }));
  await expect(plate).toBeInViewport();
  await page.evaluate(() => new Promise<void>(resolve => requestAnimationFrame(() => requestAnimationFrame(() => resolve()))));
  expect(await plays.evaluate(log => log.filter(a => a.id === "gallery-plate").length)).toBe(1);
  await plays.dispose();
});

test("reduced motion exposes the same artwork immediately and suppresses the gallery choreography", async ({ page }) => {
  await observe(page, true);
  await page.goto("/studio");
  await expect(page.locator("html")).toHaveAttribute("data-gallery-motion", "static");
  await expect(page.locator(".state-opening")).toHaveCount(0);
  const art = page.locator('main [data-gallery-enter="plate"]').first();
  await expect(art).toBeVisible();
  await expect.poll(async () => (await samples(page, "/studio")).length).toBeGreaterThan(2);
  expect((await samples(page, "/studio")).every(v => !v.title && v.opacity === 0)).toBe(true);
  expect(await art.evaluate(node => node.getAnimations().length)).toBe(0);
});
