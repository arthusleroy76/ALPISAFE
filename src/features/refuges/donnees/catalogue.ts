/** Lecture des fichiers statiques du catalogue, gardés en mémoire. Un échec ne l'est pas. */
import { cellOf, cellsFor } from "@/features/refuges/logique/catalogue/cells";
import { readPoints, type Point } from "@/features/refuges/logique/catalogue/points";
import type { Structure } from "@/features/refuges/logique/catalogue/structure";
import type { HutArea } from "@/features/refuges/logique/refuges";
import { object, text } from "@/shared/validation/read";

const FOLDER = "/data/refuges/";

type Index = { cells: Record<string, number>; dataDate: string | null; moved: Record<string, string> };

/** Anciens identifiants des fiches réunies : ce qui n'est pas un identifiant est ignoré. */
const readMoved = (json: unknown): Index["moved"] =>
  Object.fromEntries(Object.entries(Array.isArray(json) ? {} : object(json)).flatMap(([old, to]) => (text(to) ? [[old, text(to)]] : [])));

const readIndex = (json: unknown): Index | null => {
  const { cells, dataDate, moved } = object(json);
  return cells && typeof cells === "object" ? { cells: cells as Index["cells"], dataDate: text(dataDate) || null, moved: readMoved(moved) } : null;
};

const readCell = (json: unknown): Structure[] | null => {
  const { structures } = object(json);
  return Array.isArray(structures) ? (structures as Structure[]) : null;
};

/** Fichiers JSON d'un dossier du site. Rejette si un fichier manque ou est illisible. */
export function jsonFiles(folder: string, fetcher: typeof fetch) {
  const kept = new Map<string, Promise<unknown>>();

  return function file<T>(name: string, read: (json: unknown) => T | null): Promise<T> {
    let pending = kept.get(name) as Promise<T> | undefined;
    if (!pending) {
      pending = (async () => {
        const response = await fetcher(`${folder}${name}`);
        const value = response.ok ? read(await response.json()) : null;
        if (value === null) throw new Error(`${name} illisible`);
        return value;
      })();
      pending.catch(() => kept.delete(name));
      kept.set(name, pending);
    }
    return pending;
  };
}

export function createCatalogue(fetcher: typeof fetch = (input, init) => fetch(input, init)) {
  const file = jsonFiles(FOLDER, fetcher);

  const index = () => file("index.json", readIndex);
  const cell = (id: string) => file(`${id}.json`, readCell);
  const failed = () => ({ status: "failed" as const });

  return {
    points: (): Promise<({ status: "ok"; points: Point[] } & Index) | { status: "failed" }> =>
      Promise.all([file("points.json", readPoints), index()])
        .then(([points, { dataDate, cells, moved }]) => ({ status: "ok" as const, points, dataDate, cells, moved }))
        .catch(failed),

    structure: (id: string, near: { lat: number; lng: number }): Promise<
      { status: "ok"; structure: Structure } | { status: "missing" } | { status: "failed" }
    > =>
      (async () => {
        const name = cellOf(near.lat, near.lng);
        const found = (await index()).cells[name] ? (await cell(name)).find((s) => s.id === id) : undefined;
        return found ? { status: "ok" as const, structure: found } : { status: "missing" as const };
      })().catch(failed),

    area: (area: HutArea): Promise<
      | { status: "ok"; structures: Structure[]; dataDate: string | null; partial: boolean }
      | { status: "outside" } | { status: "failed" }
    > =>
      (async () => {
        const { cells, dataDate } = await index();
        const wanted = cellsFor(area.bbox);
        const covered = wanted.filter((name) => name in cells);
        if (!covered.length) return { status: "outside" as const };
        const structures = await Promise.all(covered.filter((name) => cells[name]).map(cell));
        return { status: "ok" as const, structures: structures.flat(), dataDate, partial: covered.length < wanted.length };
      })().catch(failed),
  };
}
