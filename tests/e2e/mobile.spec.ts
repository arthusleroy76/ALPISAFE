import { choose, expect, explorer, importTrack, openMap, test } from "./support";

test("sur téléphone, le panneau inférieur change de hauteur en laissant la carte visible", async ({ page }) => {
  await openMap(page);
  await importTrack(page, "deux-segments-fictif.gpx");
  await expect(explorer(page)).toHaveAttribute("data-sheet", "half");
  const mapHeight = async () => (await page.locator(".map-area").boundingBox())!.height;
  const half = await mapHeight();
  expect(half).toBeGreaterThan(250);

  await page.getByRole("button", { name: "Réduire le panneau" }).tap();
  await expect(explorer(page)).toHaveAttribute("data-sheet", "peek");
  expect(await mapHeight()).toBeGreaterThan(half);
  await page.getByRole("button", { name: "Agrandir le panneau" }).tap();
  await page.getByRole("button", { name: "Agrandir le panneau" }).tap();
  await expect(explorer(page)).toHaveAttribute("data-sheet", "full");
  await expect(page.getByTestId("stat-distance")).toBeVisible();
});

test("au doigt : bascule 3D, point du profil et cibles assez grandes", async ({ page }) => {
  await openMap(page);
  await importTrack(page, "deux-segments-fictif.gpx");
  await choose(page, "Vue en deux ou trois dimensions", "3D");
  await expect(explorer(page)).toHaveAttribute("data-mode", "3d");
  const slider = page.getByRole("slider");
  await slider.scrollIntoViewIfNeeded();
  const box = (await slider.boundingBox())!;
  await page.touchscreen.tap(box.x + box.width - 14, box.y + box.height / 2);
  await expect(page.getByTestId("profile-readout")).toContainText("altitude");

  for (const button of await page.locator(".overlay-camera button, .sheet-handle button, .tabs button, .theme-toggle").all()) {
    const size = (await button.boundingBox())!;
    expect(Math.min(size.width, size.height)).toBeGreaterThanOrEqual(44);
  }
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  expect(overflow).toBeLessThanOrEqual(0);
});
