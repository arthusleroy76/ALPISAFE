import { expect, test } from "./support";

test("chaque page porte la politique de sécurité : fournisseurs déclarés seulement, aucun cadre", async ({ request }) => {
  for (const path of ["/fr", "/fr/carte", "/fr/sources"]) {
    const response = await request.get(path);
    const policy = response.headers()["content-security-policy"] ?? "";
    expect(policy, path).toContain("default-src 'self'");
    expect(policy, path).toContain("frame-ancestors 'none'");
    expect(policy, path).toContain("object-src 'none'");
    expect(policy, path).toContain("https://tiles.openfreemap.org");
    expect(policy, path).not.toContain("'unsafe-eval'");
    expect(policy, path).not.toContain("api.camptocamp.org");
  }
});
