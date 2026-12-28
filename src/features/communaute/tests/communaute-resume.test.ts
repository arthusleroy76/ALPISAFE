import { describe, expect, it } from "vitest";
import { copyText, findingLines, whenText } from "@/features/communaute/logique/resume";
import { local, observation } from "./exemple";

const now = Date.parse(local(27, 18, 0));
const full = observation({
  signs: { avalanche: "yes", windSlab: "yes", woum: "no", cracks: "no" },
  avalanche: { type: "slab", size: "medium", age: "today", trigger: "natural" },
  windSlab: ["drifting"],
  visibility: "medium",
  wind: "strong",
});

describe("texte copié", () => {
  it("suit le gabarit, dans l'ordre", () => {
    expect(copyText(full, now)).toBe([
      "Observation perso, non vérifiée. Pas un bulletin d’avalanche.",
      "Observé le 27/12 vers 10 h 15 (vu de loin)",
      "45.923, 6.870, env. 2350 m, pente NE",
      "Vu : avalanche (plaque, moyenne, partie toute seule, aujourd’hui) ; neige soufflée (emportée en ce moment)",
      "Pas vu ni entendu : woum, fissures",
      "Visibilité moyenne, vent fort (ressenti)",
      "Le reste n’a pas été regardé.",
    ].join("\n"));
  });

  it("omet les lignes vides et les détails inconnus", () => {
    const only = observation({ signs: { avalanche: "yes" }, mode: "near" });
    expect(copyText(only, now).split("\n")).toEqual([
      "Observation perso, non vérifiée. Pas un bulletin d’avalanche.",
      "Observé le 27/12 vers 10 h 15 (vu de près)",
      "45.923, 6.870, env. 2350 m, pente NE",
      "Vu : avalanche",
      "Le reste n’a pas été regardé.",
    ]);
  });

  it("écrit le massif, le terrain plat et le mot", () => {
    const text = copyText(observation({ massif: "Mont-Blanc", aspect: "flat", note: "Cassure sous la crête fictive" }), now);
    expect(text).toContain("\nMont-Blanc 45.923, 6.870, env. 2350 m, terrain plat\n");
    expect(text).toContain("\nMot : Cassure sous la crête fictive\nLe reste n’a pas été regardé.");
  });

  it("sépare les « rien vu » d'une visibilité mauvaise", () => {
    const blind = observation({ signs: { avalanche: "no", windSlab: "no", glide: "no", woum: "no" }, visibility: "bad" });
    const lines = copyText(blind, now).split("\n");
    expect(lines).toContain("Rien vu (visibilité mauvaise) : avalanche, neige soufflée, fentes de reptation");
    expect(lines).toContain("Pas vu ni entendu : woum");
    expect(lines).toContain("Visibilité mauvaise");
  });

  it("dit « 4 ou 5 » pour une très grande, jamais « taille 4 »", () => {
    const text = copyText(observation({ avalanche: { type: "unknown", size: "veryLarge", age: "unknown", trigger: "triggered" } }), now);
    expect(text).toContain("Vu : avalanche (très grande (4 ou 5), déclenchée)");
    expect(text).not.toContain("taille 4");
  });
});

describe("gabarit entier", () => {
  const kept = observation({
    massif: "Mont-Blanc",
    signs: { newSnow: "yes", wet: "yes", avalanche: "no", woum: "no" },
    snow: { cm: 30, since: "2d" },
    wet: ["rain"],
    visibility: "bad",
    wind: "moderate",
    difficulties: ["ice", "ford"],
    note: "Pont fictif noyé",
  });

  it("écrit chaque ligne, à sa place", () => {
    expect(copyText(kept, now).split("\n")).toEqual([
      "Observation perso, non vérifiée. Pas un bulletin d’avalanche.",
      "Observé le 27/12 vers 10 h 15 (vu de loin)",
      "Mont-Blanc 45.923, 6.870, env. 2350 m, pente NE",
      "Vu : neige humide (pluie sur la neige) ; neige fraîche (environ 30 cm, estimation ; depuis 2 jours) ; verglas ou neige dure ; gué difficile ou eau en crue",
      "Rien vu (visibilité mauvaise) : avalanche",
      "Pas vu ni entendu : woum",
      "Visibilité mauvaise, vent modéré (ressenti)",
      "Mot : Pont fictif noyé",
      "Le reste n’a pas été regardé.",
    ]);
  });

  it("écrit une difficulté en toutes lettres sur la carte", () => {
    expect(findingLines(observation({ signs: {}, difficulties: ["ford"] }), now).map((line) => line.text)).toEqual(["gué difficile ou eau en crue"]);
  });
});

describe("lignes de la carte d'observation", () => {
  const texts = (kept: typeof full) => findingLines(kept, now).map((line) => line.text);

  it("écrit « pas vu » ou « pas entendu », jamais « pas de »", () => {
    const lines = texts(observation({ signs: { avalanche: "no", woum: "no" } }));
    expect(lines).toEqual(["Avalanche récente : pas vu sur mon passage", "« Woum » : pas entendu sur mon passage"]);
  });

  it("écrit « rien vu, visibilité mauvaise » pour avalanche, neige soufflée et fentes", () => {
    const lines = texts(observation({ signs: { avalanche: "no", windSlab: "no", glide: "no", cracks: "no" }, visibility: "bad" }));
    expect(lines).toContain("Avalanche récente : rien vu, visibilité mauvaise");
    expect(lines).toContain("Neige soufflée : rien vu, visibilité mauvaise");
    expect(lines).toContain("Fentes de reptation : rien vu, visibilité mauvaise");
    expect(lines).toContain("Fissures : pas vu sur mon passage");
  });

  it("marque l'estimation de neige fraîche", () => {
    expect(texts(observation({ signs: { newSnow: "yes" }, snow: { cm: 30, since: "24h" } }))).toEqual(["Neige fraîche : environ 30 cm, estimation, depuis 24 h"]);
  });

  it("écrit la date de l'année passée", () => {
    expect(whenText(local(27), Date.parse(local(40)))).toBe("27/12/2026 vers 10 h 15");
    expect(whenText(local(27), now)).toBe("27/12 vers 10 h 15");
  });
});
