import { expect, test } from "./support";

test("le pied de page mène aux mentions : éditeur anonyme, contact et hébergeur", async ({ page }) => {
  await page.goto("/fr/securite");
  await page.getByRole("navigation", { name: "À propos" }).getByRole("link", { name: "Mentions légales" }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Mentions légales");
  await expect(page.getByText("particulier, à titre non professionnel", { exact: false })).toBeVisible();
  await expect(page.getByRole("link", { name: "arthusleroy76@gmail.com" })).toHaveAttribute("href", "mailto:arthusleroy76@gmail.com");
  await expect(page.getByText("Vercel Inc.", { exact: false }).first()).toBeVisible();
});
