import { describe, expect, it } from "vitest";
import { addLine, COUNT_MAX, formatMass, LINES_MAX, packTotals, parseGrams, readLines, removeLine, setCount, totalsText, type Line } from "@/features/preparation-sorties/logique/sortie/pack";
import { forgetGear, GEAR_MAX, keepGear, parseGear } from "@/features/preparation-sorties/logique/sortie/gear";

const weighed = (name: string, grams: number, count = 1): Line => ({ name, weight: { grams, basis: "pese" }, count });
const guessed = (name: string, grams: number, count = 1): Line => ({ name, weight: { grams, basis: "estime" }, count });
const bare = (name: string, count = 1): Line => ({ name, weight: null, count });

describe("saisie du poids", () => {
  it("lit des grammes entiers, vides ou refusés sans rien corriger", () => {
    expect(parseGrams("")).toEqual({ ok: true, grams: null });
    expect(parseGrams(" 850 ")).toEqual({ ok: true, grams: 850 });
    for (const raw of ["0", "-5", "1,5", "12 kg", "50001", "abc"]) expect(parseGrams(raw)).toEqual({ ok: false });
    expect(parseGrams("50000")).toEqual({ ok: true, grams: 50_000 });
  });
  it("écrit les masses à la française", () => {
    expect(formatMass(850)).toBe("850 g");
    expect(formatMass(4200)).toBe("4,2 kg");
    expect(formatMass(12_500)).toBe("12,5 kg");
  });
});

describe("lignes du sac", () => {
  it("ajoute une ligne avec son poids et sa quantité, sans doublon de nom", () => {
    const one = addLine([], { name: "  Corde   de 60 m ", grams: 3100, basis: "pese", count: 1 });
    expect(one).toEqual([weighed("Corde de 60 m", 3100)]);
    expect(addLine(one, { name: "corde de 60 M", grams: 1, basis: "estime", count: 1 })).toBe(one);
  });
  it("garde une ligne sans poids, et n'invente aucune base de poids pour elle", () => {
    expect(addLine([], { name: "Gants", grams: null, basis: "estime", count: 2 })).toEqual([bare("Gants", 2)]);
  });
  it("refuse un nom vide, une quantité hors bornes et un sac plein", () => {
    const start: Line[] = [];
    expect(addLine(start, { name: " ", grams: null, basis: "pese", count: 1 })).toBe(start);
    expect(addLine(start, { name: "A", grams: null, basis: "pese", count: 0 })).toBe(start);
    expect(addLine(start, { name: "A", grams: null, basis: "pese", count: COUNT_MAX + 1 })).toBe(start);
    const full = Array.from({ length: LINES_MAX }, (_, i) => bare(`Objet ${i}`));
    expect(addLine(full, { name: "Un de trop", grams: null, basis: "pese", count: 1 })).toBe(full);
  });
  it("change la quantité sans sortir des bornes, et retire une ligne", () => {
    const lines = [weighed("A", 100), bare("B")];
    expect(setCount(lines, "A", 3)[0].count).toBe(3);
    expect(setCount(lines, "A", 0)).toBe(lines);
    expect(setCount(lines, "A", COUNT_MAX + 1)).toBe(lines);
    expect(removeLine(lines, "A")).toEqual([bare("B")]);
  });
});

describe("poids total", () => {
  it("sépare le pesé de l'estimé et compte à part ce qui n'a pas de poids", () => {
    const totals = packTotals([weighed("Corde", 3100), guessed("Gourde", 500, 2), weighed("Piolet", 450, 2), bare("Gants")]);
    expect(totals).toEqual({ weighed: 4000, estimated: 1000, unweighed: 1, pieces: 6 });
  });
  it("ne dit rien d'un sac vide", () => {
    expect(totalsText(packTotals([]))).toBe("");
  });
  it("écrit les trois parts, et dit que les lignes sans poids ne comptent pas", () => {
    expect(totalsText(packTotals([weighed("Corde", 3100), guessed("Gourde", 500, 2), bare("Gants"), bare("Bonnet")]))).toBe(
      "Pesé : 3,1 kg · estimé : 1,0 kg · 2 lignes sans poids, non comptées",
    );
    expect(totalsText(packTotals([bare("Gants")]))).toBe("1 ligne sans poids, non comptée");
    expect(totalsText(packTotals([weighed("Corde", 800)]))).toBe("Pesé : 800 g");
  });
  it("n'additionne jamais l'estimé au pesé en un seul total", () => {
    expect(totalsText(packTotals([weighed("A", 1000), guessed("B", 1000)]))).not.toMatch(/2,0 kg|total/i);
  });
});

describe("relecture", () => {
  it("écarte les lignes abîmées et ramène une quantité absurde à un", () => {
    expect(
      readLines([
        { name: "Corde", weight: { grams: 3100, basis: "pese" }, count: 1 },
        { name: "Gants", weight: { grams: -4, basis: "pese" }, count: "x" },
        { name: 7 },
        { name: "Bonnet", weight: { grams: 90, basis: "inconnue" }, count: 500 },
        "n'importe quoi",
      ]),
    ).toEqual([weighed("Corde", 3100), bare("Gants"), bare("Bonnet")]);
    expect(readLines("pas une liste")).toEqual([]);
  });
});

describe("mon matériel, gardé sur l'appareil", () => {
  it("relit le stockage sans planter et sans doublon", () => {
    expect(parseGear(null)).toEqual([]);
    expect(parseGear("{pas du json")).toEqual([]);
    expect(parseGear(JSON.stringify([{ name: "Corde", weight: { grams: 3100, basis: "pese" } }, { name: "corde" }, { name: "Gants", count: 9 }]))).toEqual([
      { name: "Corde", weight: { grams: 3100, basis: "pese" } },
      { name: "Gants", weight: null },
    ]);
  });
  it("garde une ligne sans sa quantité, et remplace l'objet du même nom", () => {
    const first = keepGear([], weighed("Corde", 3100, 2));
    expect(first).toEqual([{ name: "Corde", weight: { grams: 3100, basis: "pese" } }]);
    expect(keepGear(first, guessed("corde", 3000))).toEqual([{ name: "corde", weight: { grams: 3000, basis: "estime" } }]);
  });
  it("oublie un objet, et ne dépasse pas sa capacité", () => {
    expect(forgetGear([{ name: "Corde", weight: null }], "corde")).toEqual([]);
    const full = Array.from({ length: GEAR_MAX }, (_, i) => ({ name: `Objet ${i}`, weight: null }));
    expect(keepGear(full, bare("Un de trop"))).toBe(full);
  });
});
