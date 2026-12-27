import { expect, test } from "./support";
import { day, outing, seed } from "./carnet-support";

test("au doigt : cibles de 44 px, noms longs sans débordement, et une date passée se dit faite", async ({ page }) => {
  const long = "Traversée fictive des arêtes au nom interminable-sans-coupure-possible-dans-la-largeur";
  await seed(page, [
    outing({ id: "a", title: long, date: day(2) }),
    outing({ id: "b", title: "Course passée", date: day(-2) }),
    outing({ id: "c", title: long, status: "faite", done: { on: day(-9), note: "Très longue note. ".repeat(33) } }),
  ]);
  const overflow = () => page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  for (const width of [360, 412, 768]) {
    await page.setViewportSize({ width, height: 800 });
    expect(await overflow(), `${width} px`).toBeLessThanOrEqual(0);
  }
  await page.setViewportSize({ width: 412, height: 800 });
  await page.getByRole("button", { name: "Plus : Course passée" }).tap();
  for (const target of await page.locator(".carnet").locator("button, a, summary, label.button").filter({ visible: true }).all()) {
    const box = (await target.boundingBox())!;
    expect(box.height, await target.innerText()).toBeGreaterThanOrEqual(44);
  }
  expect(await overflow()).toBeLessThanOrEqual(0);
  await page.getByRole("button", { name: "Faite : Course passée" }).tap();
  await expect(page.getByRole("heading", { name: "Faites (2)" })).toBeVisible();
});
