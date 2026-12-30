import { existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { expect, test } from "vitest";
import { missionMail } from "@/features/essai/logique/retour";
import { CONTACT } from "@/shared/contact";
import { frEssai } from "@/shared/i18n/fr-essai";
import { PUBLIC_PATHS } from "@/shared/seo/site";

const pageFile = (href: string) => fileURLToPath(new URL(`../../../app/[lang]${new URL(href, "https://exemple.test").pathname.slice("/fr".length)}/page.tsx`, import.meta.url));

test("cinq missions aux clés distinctes, chacune avec un départ qui a sa page", () => {
  expect(frEssai.missions).toHaveLength(5);
  expect(new Set(frEssai.missions.map((mission) => mission.key)).size).toBe(5);
  for (const { from } of frEssai.missions) expect(existsSync(pageFile(from.href)), from.href).toBe(true);
});

test("aucun départ ne mène à l’ancienne carte", () => {
  for (const { from } of frEssai.missions) expect(from.href).not.toContain("/fr/carte/outils");
});

test("la page reste hors du plan du site", () => {
  expect(PUBLIC_PATHS).not.toContain("/fr/essai");
});

test.each(frEssai.missions)("le message de « $title » porte son objet, les questions et sa note", (mission) => {
  const href = missionMail(mission);
  const mail = new URL(href);
  expect(mail.pathname).toBe(CONTACT);
  expect(mail.searchParams.get("subject")).toBe(`AlpiSafe, essai : ${mission.title}`);
  const body = mail.searchParams.get("body")!;
  for (const line of ["Appareil et navigateur", "Temps passé", ...frEssai.questions, mission.note]) expect(body).toContain(line);
  expect(href.length).toBeLessThan(2000);
});
