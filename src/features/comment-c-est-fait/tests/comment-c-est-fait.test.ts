import { describe, expect, it } from "vitest";
import { CORRECTIONS } from "@/features/comment-c-est-fait/donnees/corrections";
import { CONTACT, mailtoHref } from "@/shared/contact";
import { PUBLIC_PATHS } from "@/shared/seo/site";
import { isDay } from "@/shared/validation/read";

describe("courriel prérempli", () => {
  it("vise l’adresse publiée dans les mentions légales", () => {
    expect(CONTACT).toBe("arthusleroy76@gmail.com");
    expect(mailtoHref("a", "b")).toMatch(new RegExp(`^mailto:${CONTACT}\\?`));
  });

  it("encode l’objet et le corps sans « + » à la place des espaces", () => {
    const href = mailtoHref("Une erreur & un doute", "Page :\nCe qui est faux ? 100 %");
    expect(href).not.toMatch(/[ +]/);
    expect(href).toContain("subject=Une%20erreur%20%26%20un%20doute");
    expect(href).toContain("&body=Page%20%3A%0D%0ACe%20qui%20est%20faux%20%3F%20100%20%25");
  });
});

describe("journal des corrections", () => {
  it("porte des dates valides, de la plus récente à la plus ancienne", () => {
    expect(CORRECTIONS.length).toBeGreaterThan(0);
    const days = CORRECTIONS.map(({ day }) => day);
    for (const day of days) expect(isDay(day), day).toBe(true);
    expect(days).toEqual([...days].sort().reverse());
  });

  it("dit pour chaque ligne ce qui était faux et ce que le site fait maintenant", () => {
    for (const { wrong, now } of CORRECTIONS) {
      expect(wrong.trim()).not.toBe("");
      expect(now.trim()).not.toBe("");
    }
  });
});

it("la page est au sitemap", () => {
  expect(PUBLIC_PATHS).toContain("/fr/comment-c-est-fait");
});
