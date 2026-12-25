import { describe, expect, it } from "vitest";
import { buildCatalogue, type CellResponse } from "@/features/refuges/logique/catalogue/build";

const TODAY = "2026-12-25";
const hut = (id: number, lat: number, lon: number, name: string) => ({ type: "node", id, lat, lon, tags: { tourism: "alpine_hut", name } });

function response(country: string, ...huts: ReturnType<typeof hut>[]) {
  return {
    osm3s: { timestamp_osm_base: "2026-12-23T00:00:00Z" },
    elements: [...huts, { type: "area", id: 1, tags: { "ISO3166-1": country } }, ...huts.map(({ type, id }) => ({ type, id }))],
  };
}
const cell = (key: string, ...parts: unknown[]): CellResponse => ({ cell: key, parts: parts.map((data) => ({ collectedOn: TODAY, data })) });
const build = (read: CellResponse[], unread: string[] = [], previous = []) => buildCatalogue({ read, unread, previous, contours: [], today: TODAY });

describe("assemblage du catalogue", () => {
  const border = hut(1, 45.9, 6.99999, "Refuge du Col");
  const first = build([cell("N45E006", response("FR", border)), cell("N45E007", response("IT", border, hut(2, 45.2, 7.2, "Rifugio B")))]);

  it("un refuge lu des deux côtés d'une frontière : un seul enregistrement, les deux pays", () => {
    const col = first.structures.filter((s) => s.name === "Refuge du Col");
    expect(col).toHaveLength(1);
    expect(col[0].countries).toEqual(["FR", "IT"]);
  });

  it("range par case et compte par pays", () => {
    expect(first.index.cells).toEqual({ N45E006: 1, N45E007: 1 });
    expect(first.index.counts).toEqual({ total: 2, missing: 0, byCountry: { FR: 1, IT: 2 } });
    expect(first.index).toMatchObject({ licence: "ODbL 1.0", dataDate: "2026-12-23", unread: [] });
  });

  it("une case non lue est nommée et garde ce qu'elle avait", () => {
    const next = buildCatalogue({ read: [], unread: ["N45E006", "N45E007"], previous: first.structures, contours: [], today: "2027-01-10" });
    expect(next.index.unread).toEqual(["N45E006", "N45E007"]);
    expect(next.structures).toEqual(first.structures);
    expect(next.changes.missing).toEqual([]);
  });

  it("une case lue et vide est comptée à zéro", () => {
    expect(build([cell("N45E006", response("FR"))]).index.cells).toEqual({ N45E006: 0 });
  });

  it("un centre hors des cases de la zone n'entre pas", () => {
    expect(build([cell("N45E006", response("FR", hut(3, 49, 6.5, "Loin")))]).structures).toEqual([]);
  });

  it("une paire publiée et à relire porte les deux identifiants", () => {
    const { structures, toReview } = build([cell("N45E006", response("FR", hut(5, 45.5, 6.5, "Refuge C"), hut(6, 45.5001, 6.5, "Local d'hiver")))]);
    expect(structures).toHaveLength(2);
    expect([toReview[0].keptId, toReview[0].otherId].sort()).toEqual(structures.map((s) => s.id).sort());
  });

  it("compte les rejets par motif", () => {
    const closed = hut(4, 45.1, 6.1, "Privé");
    Object.assign(closed.tags, { access: "private" });
    expect(build([cell("N45E006", response("FR", closed))]).rejected).toEqual([{ ref: "node/4", reason: "accès privé ou interdit" }]);
  });
});
