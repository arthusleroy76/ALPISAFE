import { describe, expect, it } from "vitest";
import { buildChart } from "@/shared/trace/chart";
import { snowRubric } from "@/features/preparation-sorties/logique/sortie/outing-snow";
import type { Bra } from "@/features/meteo-avalanches/avalanches/logique/bra";

const depth = {
  at: null, north: 1900, south: 2400,
  levels: [{ altitude: 2000, north: 40, south: 15 }, { altitude: 2500, north: 0, south: null }],
};
const bra = {
  massif: "Belledonne", publishedAt: Date.parse("2026-12-27T15:00:00Z"), writtenAt: null, validTo: Date.parse("2026-12-28T23:00:00Z"),
  details: { depth },
} as unknown as Bra;
const now = Date.parse("2026-12-28T10:00:00Z");
const base = { massif: 8, answer: { status: "ok" as const, bulletin: bra, receivedAt: now }, outside: false, startElevation: 1012.4, now };

describe("rubrique Neige de la synthèse", () => {
  it("pose côte à côte le départ et les limites du bulletin, avec massif et date, sans les comparer", () => {
    const rubric = snowRubric(base);
    expect(rubric.state).toBe("known");
    expect(rubric.facts).toEqual([
      "Ton départ est à 1012 m. Bulletin Belledonne du 27 décembre 2026 : altitude d’enneigement continu 1900 m en versant nord, 2400 m en versant sud.",
      "À 2000 m : 40 cm en versant nord, 15 cm en versant sud (épaisseur moyenne hors piste, à l’échelle du massif).",
      "À 2500 m : 0 cm en versant nord (épaisseur moyenne hors piste, à l’échelle du massif).",
      "Valeurs pour tout le massif, pas pour ta vallée ni ta pente. Elles ne disent pas si l’on peut chausser.",
    ]);
    expect(rubric.lines).toEqual({ north: 1900, south: 2400 });
    expect(rubric.facts.join(" ")).not.toMatch(/sous |à pied|portage/);
  });

  it("n'écrit rien pour une valeur absente : ni zéro, ni phrase sur le départ sans altitude", () => {
    const one = { ...bra, details: { depth: { at: null, north: null, south: 2400, levels: [] } } } as unknown as Bra;
    const rubric = snowRubric({ ...base, startElevation: null, answer: { ...base.answer, bulletin: one } });
    expect(rubric.facts[0]).toBe("Bulletin Belledonne du 27 décembre 2026 : altitude d’enneigement continu 2400 m en versant sud.");
    expect(rubric.lines).toEqual({ north: null, south: 2400 });
    const none = { ...bra, details: undefined } as unknown as Bra;
    expect(snowRubric({ ...base, answer: { ...base.answer, bulletin: none } }).facts).toEqual(["Le bulletin Belledonne du 27 décembre 2026 ne donne ni altitude ni épaisseur d’enneigement."]);
  });

  it("dit l'absence de bulletin, la panne, le hors de France et ce qui reste à demander", () => {
    const expired = snowRubric({ ...base, now: Date.parse("2026-12-30T10:00:00Z") });
    expect(expired).toMatchObject({ state: "none", facts: ["Aucun bulletin en cours pour ce massif."], lines: null });
    expect(snowRubric({ ...base, answer: { status: "none" } }).facts).toEqual(["Aucun bulletin en cours pour ce massif."]);
    expect(snowRubric({ ...base, answer: { status: "failed" } })).toMatchObject({ state: "none", facts: ["Le bulletin n’a pas pu être lu pour l’instant. Rien n’est comblé à la place."] });
    expect(snowRubric({ ...base, massif: null, answer: null, outside: true })).toMatchObject({ state: "none", facts: ["Ton départ n’est dans aucun massif du bulletin français. AlpiSafe ne reprend pas d’altitude d’enneigement hors de France."] });
    expect(snowRubric({ ...base, answer: null })).toMatchObject({ state: "not-loaded", facts: ["Pas encore chargé : lance « Rassembler les infos »."] });
    expect(snowRubric({ ...base, massif: null, answer: null })).toMatchObject({ state: "not-loaded", facts: ["Choisis un massif plus haut, puis lance « Rassembler les infos »."] });
    expect(snowRubric({ ...base, outside: true }).facts[0]).toContain("aucun massif");
  });

  it("le profil garde dans son cadre les altitudes ajoutées", () => {
    const samples = [{ d: 0, ele: 1000, seg: 0 }, { d: 1000, ele: 1100, seg: 0 }] as Parameters<typeof buildChart>[0];
    const box = { width: 320, height: 100, left: 0, right: 0, top: 0, bottom: 0 };
    expect(buildChart(samples, { ...box, include: [2400] })!.domain[1]).toBeGreaterThanOrEqual(2400);
  });
});
