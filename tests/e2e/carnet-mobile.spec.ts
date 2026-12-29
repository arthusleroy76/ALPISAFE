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
  const more = page.getByRole("button", { name: "Plus : Course passée" });
  await more.tap();
  // Le bouton s'écrase à l'appui : on mesure une fois qu'il a repris sa taille.
  await expect.poll(() => more.evaluate((el) => el.getAnimations().length)).toBe(0);
  for (const target of await page.locator(".carnet").locator("button, a, summary, label.button").filter({ visible: true }).all()) {
    const box = (await target.boundingBox())!;
    expect(box.height, await target.innerText()).toBeGreaterThanOrEqual(44);
  }
  expect(await overflow()).toBeLessThanOrEqual(0);
  await page.getByRole("button", { name: "Faite : Course passée" }).tap();
  await expect(page.getByRole("heading", { name: "Faites (2)" })).toBeVisible();
});

test("au doigt : « Plus » reste à côté du nom, les trois réponses sur une ligne, et le nom tient à ses faits", async ({ page }) => {
  await seed(page, [outing({ id: "a", title: "Passée", date: day(-2) }), outing({ id: "b", title: "Souhaitée" })]);
  const box = async (name: string, role: "button" | "link" = "button") => (await page.getByRole(role, { name, exact: true }).boundingBox())!;
  const middle = ({ y, height }: { y: number; height: number }) => y + height / 2;
  for (const width of [360, 412]) {
    await page.setViewportSize({ width, height: 800 });
    for (const title of ["Passée", "Souhaitée"]) {
      expect(Math.abs(middle(await box(`Plus : ${title}`)) - middle(await box(title, "link"))), `${title}, ${width} px`).toBeLessThan(4);
    }
    const [done, later, off] = [await box("Faite : Passée"), await box("Reportée : Passée"), await box("Annulée : Passée")];
    expect([later.y, off.y], `${width} px`).toEqual([done.y, done.y]);
    // Les boutons ne collent pas au texte, et le nom ne s'éloigne pas de ce qui le décrit.
    const row = page.locator("#sortie-a");
    const [when, where] = [(await row.locator(".carnet-meta").first().boundingBox())!, (await row.locator(".carnet-meta").last().boundingBox())!];
    expect(done.y - (where.y + where.height)).toBeGreaterThanOrEqual(8);
    const name = await box("Passée", "link");
    expect(when.y - middle(name)).toBeLessThanOrEqual(22);
  }
});

test("un nom sur plusieurs lignes et le champ de la note ne collent pas à ce qui suit", async ({ page }) => {
  await seed(page, [outing({ id: "a", title: "Traversée fictive des arêtes au nom bien trop long pour une ligne", status: "faite", date: day(-3), done: { on: day(-3), note: "" } })]);
  const row = page.locator("#sortie-a");
  const text = await row.locator(".carnet-name").evaluate((node) => {
    const range = document.createRange();
    range.selectNodeContents(node);
    return { bottom: range.getBoundingClientRect().bottom + scrollY, lines: range.getBoundingClientRect().height / 24 };
  });
  expect(text.lines).toBeGreaterThan(1.5);
  const when = await row.locator(".carnet-meta").first().evaluate((node) => node.getBoundingClientRect().top + scrollY);
  expect(when - text.bottom).toBeGreaterThanOrEqual(3);

  await page.getByRole("button", { name: /^Ajouter une note/ }).tap();
  const [field, close] = [(await page.getByRole("textbox").boundingBox())!, (await page.getByRole("button", { name: "Terminé" }).boundingBox())!];
  expect(close.y - (field.y + field.height)).toBeGreaterThanOrEqual(8);
});
