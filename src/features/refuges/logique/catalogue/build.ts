/** Des réponses Overpass au catalogue : lecture, pays, massif, doublons, identifiants, index. Sans réseau. */
import type { MassifContour } from "@/features/meteo-avalanches/avalanches/logique/massif-at";
import { cellOf, ZONES } from "./cells";
import { mergeDuplicates, refKeys } from "./duplicates";
import { massifName } from "./geography";
import { readResponse, readStructure } from "./osm";
import { applyRegistry } from "./registry";
import type { Structure } from "./structure";

export type CellResponse = { cell: string; parts: { collectedOn: string; data: unknown }[] };

export function buildCatalogue({ read, unread, previous, contours, today }: {
  read: CellResponse[]; unread: string[]; previous: Structure[]; contours: MassifContour[]; today: string;
}) {
  const zoneCells = new Set(ZONES.flatMap((zone) => zone.cells));
  const candidates: Structure[] = [];
  const rejected = new Map<string, string>();
  const dataDates: string[] = [];
  for (const { collectedOn, data } of read.flatMap((cell) => cell.parts)) {
    const response = readResponse(data);
    if (!response) throw new Error("réponse gardée illisible : supprimer le cache et relancer");
    if (response.dataDate) dataDates.push(response.dataDate);
    for (const found of response.found) {
      const ref = `${found.element.type}/${found.element.id}`;
      const result = readStructure(found, collectedOn);
      if ("rejected" in result) rejected.set(ref, result.rejected);
      else if (zoneCells.has(cellOf(result.structure.lat, result.structure.lng))) candidates.push(result.structure);
    }
  }

  const { structures: kept, toReview, merges } = mergeDuplicates(candidates);
  for (const structure of kept) structure.massif = massifName(structure, structure.countries, contours);

  const readCells = new Set(read.map((cell) => cell.cell));
  const stillListed = [...toReview.flatMap(({ other, published }) => (published ? [] : refKeys(other))), ...[...rejected.keys()].map((ref) => `osm:${ref}`)];
  const { structures, ...changes } = applyRegistry(kept, previous, (s) => readCells.has(cellOf(s.lat, s.lng)), today, stillListed);
  structures.sort((a, b) => a.id.localeCompare(b.id));

  const cells: Record<string, number> = Object.fromEntries([...readCells].sort().map((cell) => [cell, 0]));
  const byCountry: Record<string, number> = {};
  for (const structure of structures) {
    const cell = cellOf(structure.lat, structure.lng);
    cells[cell] = (cells[cell] ?? 0) + 1;
    for (const country of structure.countries) byCountry[country] = (byCountry[country] ?? 0) + 1;
  }

  // Les identifiants des structures gardées ne sont connus qu'après le registre.
  const idByRef = new Map(structures.flatMap((s) => refKeys(s).map((key) => [key, s.id] as const)));
  return {
    structures,
    index: {
      source: "OpenStreetMap",
      licence: "ODbL 1.0",
      licenceUrl: "https://opendatacommons.org/licenses/odbl/1-0/",
      attribution: "© les contributeurs d'OpenStreetMap",
      /** La plus ancienne des réponses : aucune donnée du catalogue n'est plus vieille. */
      dataDate: dataDates.sort()[0] ?? null,
      collectedOn: today,
      counts: { total: structures.length, missing: structures.filter((s) => s.missingSince).length, byCountry },
      cells,
      /** Jamais lues : une zone non lue n'est pas une zone vide. */
      unread: [...unread].sort(),
    },
    rejected: [...rejected].map(([ref, reason]) => ({ ref, reason })),
    toReview: toReview.map((doubt) => ({
      ...doubt, keptId: idByRef.get(refKeys(doubt.kept)[0])!, otherId: idByRef.get(refKeys(doubt.other)[0]) ?? null,
    })),
    merges,
    changes,
  };
}
