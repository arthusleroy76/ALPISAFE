import { readdirSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { OFFICIAL_SOURCES, type OfficialIndex, type OfficialRecord } from "@/features/refuges/logique/catalogue/officiel";
import { cellOf } from "@/features/refuges/logique/catalogue/cells";

const read = (path: string) => JSON.parse(readFileSync(`public/data/${path}`, "utf8"));
const index: OfficialIndex = read("refuges-officiels/index.json");

describe("fichiers publiés des organismes publics", () => {
  it("chaque structure citée existe dans la même case du catalogue", () => {
    for (const cell of index.cells) {
      const catalogue = new Map<string, { lat: number; lng: number }>(
        read(`refuges/${cell}.json`).structures.map((s: { id: string; lat: number; lng: number }) => [s.id, s]),
      );
      for (const id of Object.keys(read(`refuges-officiels/${cell}.json`).structures)) {
        const found = catalogue.get(id);
        expect(found, `${cell} ${id}`).toBeDefined();
        expect(cellOf(found!.lat, found!.lng)).toBe(cell);
      }
    }
  });

  it("l'index annonce exactement les cases présentes, les quatre sources et leurs comptes", () => {
    const files = readdirSync("public/data/refuges-officiels").filter((file) => file !== "index.json");
    expect(files.sort()).toEqual(index.cells.map((cell) => `${cell}.json`).sort());
    expect(index.sources.map((source) => source.id)).toEqual(Object.keys(OFFICIAL_SOURCES));
    const records: OfficialRecord[] = index.cells.flatMap((cell) => Object.values<OfficialRecord[]>(read(`refuges-officiels/${cell}.json`).structures).flat());
    for (const source of index.sources) {
      expect(source.linked).toBe(records.filter((record) => record.source === source.id).length);
      expect(source.linked).toBeLessThanOrEqual(source.read);
      for (const key of ["licence", "licenceUrl", "attribution", "producer", "dataDate", "collectedOn"] as const) expect(source[key]).toBeTruthy();
    }
    expect(records.every((record) => record.name)).toBe(true);
  });
});
