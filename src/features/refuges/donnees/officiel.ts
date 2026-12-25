/** Lecture des fichiers des organismes publics : l'index, puis la seule case du lieu demandé. */
import { cellOf } from "@/features/refuges/logique/catalogue/cells";
import { covered, type OfficialIndex, type OfficialRecord } from "@/features/refuges/logique/catalogue/officiel";
import type { Structure } from "@/features/refuges/logique/catalogue/structure";
import { object } from "@/shared/validation/read";
import { jsonFiles } from "./catalogue";

export type OfficialAnswer =
  | { status: "found"; records: OfficialRecord[] }
  | { status: "none" }
  | { status: "uncovered" }
  | { status: "failed" };

export type Place = Pick<Structure, "id" | "lat" | "lng" | "countries" | "region">;

const readIndex = (json: unknown): OfficialIndex | null => {
  const { sources, cells } = object(json);
  return Array.isArray(sources) && Array.isArray(cells) ? ({ sources, cells } as OfficialIndex) : null;
};

const readCell = (json: unknown): Record<string, OfficialRecord[]> | null => {
  const { structures } = object(json);
  return structures && typeof structures === "object" ? (structures as Record<string, OfficialRecord[]>) : null;
};

export function createOfficial(fetcher: typeof fetch = (input, init) => fetch(input, init)) {
  const file = jsonFiles("/data/refuges-officiels/", fetcher);
  return {
    of: (place: Place): Promise<OfficialAnswer> =>
      (async (): Promise<OfficialAnswer> => {
        const index = await file("index.json", readIndex);
        const cell = cellOf(place.lat, place.lng);
        const records = index.cells.includes(cell) ? (await file(`${cell}.json`, readCell))[place.id] : undefined;
        if (records) return { status: "found", records };
        return { status: covered(place, index) ? "none" : "uncovered" };
      })().catch(() => ({ status: "failed" })),
  };
}
