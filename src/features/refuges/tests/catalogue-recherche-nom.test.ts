import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { readPoints } from "@/features/refuges/logique/catalogue/points";
import { searchByName } from "@/features/refuges/logique/catalogue/recherche-nom";

const points = readPoints(JSON.parse(readFileSync(path.join(process.cwd(), "public/data/refuges/points.json"), "utf8")))!;
const named = points.filter((point) => point.name !== null);
const flat = (name: string) => name.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim();

describe("recherche d'un refuge par son nom, sur le vrai catalogue", () => {
  it("atteint tout lieu nommé, et met les noms exacts en tête", () => {
    const sameName = new Map<string, number>();
    for (const point of named) sameName.set(flat(point.name!), (sameName.get(flat(point.name!)) ?? 0) + 1);
    const ranks = new Map<string, Map<string, number>>();
    const lost = named.filter((point) => {
      const name = point.name!;
      if (!ranks.has(name)) ranks.set(name, new Map(searchByName(points, name, "2026-12-27").map((found, rank) => [found.id, rank])));
      const rank = ranks.get(name)!.get(point.id);
      return rank === undefined || rank >= sameName.get(flat(name))!;
    });
    expect(lost.map((point) => point.name)).toEqual([]);
  }, 60_000);

  it("range le nom exact, puis les noms qui commencent par la saisie, puis le reste", () => {
    const make = (id: string, name: string) => ({ ...named[0], id, name, aliases: [] });
    const list = [make("a", "Chalet de la Pra"), make("b", "Pra Alpe"), make("c", "La Pra")];
    expect(searchByName(list, "la pra", "2026-12-27").map((point) => point.id)).toEqual(["c", "a", "b"]);
    expect(searchByName(list, "pra", "2026-12-27").map((point) => point.id)[0]).toBe("b");
    expect(searchByName(list, "  ", "2026-12-27")).toEqual([]);
  });
});
