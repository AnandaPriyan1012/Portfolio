import { expect, test } from "@playwright/test";

for (const theme of ["light", "dark"]) {
  test(`the phone Menu label is legible in ${theme} mode`, async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.addInitScript(value => localStorage.setItem("ap-atelier-theme", value), theme);
    await page.goto("/work");
    const menu = page.getByRole("button", { name: "Open menu" });
    await expect(menu).toBeVisible();
    await expect(page.locator("html")).toHaveAttribute("data-theme", theme);

    const contrast = await menu.evaluate(button => {
      const rgb = (color: string) => color.match(/[\d.]+/g)!.map(Number);
      const luminance = (color: number[]) => color.slice(0, 3).reduce((sum, channel, i) => {
        const value = channel / 255;
        const linear = value <= .04045 ? value / 12.92 : ((value + .055) / 1.055) ** 2.4;
        return sum + linear * [.2126, .7152, .0722][i];
      }, 0);

      const label = button.querySelector("span")!;
      const foreground = luminance(rgb(getComputedStyle(label).color));
      const header = rgb(getComputedStyle(button.closest("header")!).backgroundColor);
      const fill = rgb(getComputedStyle(button).backgroundColor);
      const alpha = fill[3] ?? 1;
      const background = luminance(header.map((channel, i) => fill[i] * alpha + channel * (1 - alpha)));
      return (Math.max(foreground, background) + .05) / (Math.min(foreground, background) + .05);
    });
    expect(contrast).toBeGreaterThanOrEqual(4.5);
  });
}
