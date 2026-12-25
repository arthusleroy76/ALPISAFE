import { describe, expect, it } from "vitest";
import { resolveSiteUrl } from "@/shared/seo/site";

describe("resolveSiteUrl", () => {
  it("préfère l'adresse choisie, sans barre finale", () => {
    expect(resolveSiteUrl({ NEXT_PUBLIC_SITE_URL: "https://alpisafe.test/", VERCEL_PROJECT_PRODUCTION_URL: "x.vercel.app" })).toBe("https://alpisafe.test");
  });
  it("reprend sinon le domaine de production fourni par Vercel", () => {
    expect(resolveSiteUrl({ VERCEL_PROJECT_PRODUCTION_URL: "alpisafe.vercel.app" })).toBe("https://alpisafe.vercel.app");
  });
  it("retombe sur l'adresse locale", () => {
    expect(resolveSiteUrl({})).toBe("http://localhost:3000");
  });
});
