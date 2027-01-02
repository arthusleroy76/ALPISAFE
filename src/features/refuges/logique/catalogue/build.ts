/** Des réponses Overpass au catalogue : lecture, pays, massif, doublons, identifiants, index. Sans réseau. */
import type { MassifContour } from "@/features/meteo-avalanches/avalanches/logique/massif-at";
import { cellOf, ZONES } from "./cells";
import { CONTACT_FIELDS, fitsNature, withoutIncoherentPlaces, type Claim } from "./claims";
import { mergeDuplicates, refKeys, type Decision } from "./duplicates";
import { massifName } from "./geography";
import { NO_COUNTRY, readResponse, readStructure, type Held } from "./osm";
import { applyRegistry, movedAddresses } from "./registry";
import type { Structure } from "./structure";

export type CellResponse = { cell: string; parts: { collectedOn: string; data: unknown }[] };
/** Objet OpenStreetMap relu à la main et gardé hors du catalogue (`docs/refuges/decisions-exclusions.json`). */
export type Exclusion = { ref: string; nom: string; raison: string; preuve: string };

export function buildCatalogue({ read, unread, previous, previousMoved = {}, contours, today, decisions = [], exclusions = [] }: {
  read: CellResponse[]; unread: string[]; previous: Structure[]; previousMoved?: Record<string, string>; contours: MassifContour[]; today: string;
  decisions?: Decision[]; exclusions?: Exclusion[];
}) {
  const excluded = new Set(exclusions.map((entry) => entry.ref));
  const listedRefs = new Set<string>();
  const zoneCells = new Set(ZONES.flatMap((zone) => zone.cells));
  const candidates: Structure[] = [];
  const rejected = new Map<string, string>();
  const held = new Map<string, Held>();
  const dataDates: string[] = [];
  const collected: string[] = [];
  const responses = read.map(({ cell, parts }) => ({ cell, parts: parts.map(({ collectedOn, data }) => ({ collectedOn, response: readResponse(data) })) }));
  const usable = responses.filter(({ parts }) => parts.every((part) => part.response));
  const notRead = [...unread, ...responses.filter((entry) => !usable.includes(entry)).map((entry) => entry.cell)];
  for (const { collectedOn, response } of usable.flatMap((entry) => entry.parts)) {
    collected.push(collectedOn);
    if (!response) continue;
    if (response.dataDate) dataDates.push(response.dataDate);
    for (const found of response.found) {
      const ref = `${found.element.type}/${found.element.id}`;
      if (excluded.has(ref)) {
        listedRefs.add(ref);
        rejected.set(ref, "écarté à la main");
        continue;
      }
      const result = readStructure(found, collectedOn);
      if ("rejected" in result) rejected.set(ref, result.rejected);
      else if (zoneCells.has(cellOf(result.structure.lat, result.structure.lng))) {
        candidates.push(result.structure);
        held.set(ref, result.held);
      }
    }
  }

  const published = new Set(previous.flatMap(refKeys).filter((key) => key.startsWith("osm:")));
  const { structures: kept, toReview, merges, annexes, decisions: followed } = mergeDuplicates(candidates, published, decisions);
  const incoherent: { structure: Structure; withheld: Claim[] }[] = [];
  for (const structure of kept) {
    structure.massif = massifName(structure, structure.countries, contours);
    // Après la réunion des doublons : la nature est alors celle de la fiche publiée.
    const { claims, withheld } = withoutIncoherentPlaces(structure.claims.filter((claim) => fitsNature(claim, structure.category)));
    structure.claims = claims;
    if (withheld.length) incoherent.push({ structure, withheld });
  }

  const readCells = new Set(usable.map((entry) => entry.cell));
  const stillListed = [
    ...annexes.flatMap(refKeys),
    ...toReview.flatMap(({ other, published }) => (published ? [] : refKeys(other))),
    // Un pays introuvable ne retire rien : la structure publiée sera marquée absente.
    ...[...rejected].flatMap(([ref, reason]) => (reason === NO_COUNTRY ? [] : [`osm:${ref}`])),
  ];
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
  const contacts = Object.fromEntries(CONTACT_FIELDS.map((field) => [field, {
    published: structures.flatMap((s) => [...new Set(s.claims.filter((claim) => claim.field === field).map((claim) => claim.value))]).length,
    held: [...held.values()].reduce((sum, counts) => sum + counts[field], 0),
  }])) as Record<(typeof CONTACT_FIELDS)[number], { published: number; held: number }>;

  return {
    structures,
    /** Numéros et adresses, comptés sans être recopiés. */
    contacts,
    index: {
      source: "OpenStreetMap",
      licence: "ODbL 1.0",
      licenceUrl: "https://opendatacommons.org/licenses/odbl/1-0/",
      attribution: "© les contributeurs d'OpenStreetMap",
      /** La plus ancienne des réponses : aucune donnée du catalogue n'est plus vieille. */
      dataDate: dataDates.sort()[0] ?? null,
      /** Le plus ancien jour de lecture des cases, pas celui de l'assemblage. */
      collectedOn: collected.sort()[0] ?? null,
      counts: { total: structures.length, missing: structures.filter((s) => s.missingSince).length, byCountry },
      cells,
      /** Jamais lues : une zone non lue n'est pas une zone vide. */
      unread: notRead.sort(),
      /** Ancien identifiant d'une fiche réunie à une autre, vers celui qui la porte. */
      moved: movedAddresses(previousMoved, previous, structures),
    },
    exclusions: { applied: exclusions.filter((e) => listedRefs.has(e.ref)), gone: exclusions.filter((e) => !listedRefs.has(e.ref)) },
    rejected: [...rejected].map(([ref, reason]) => ({ ref, reason })),
    toReview: toReview.map((doubt) => ({
      ...doubt, keptId: idByRef.get(refKeys(doubt.kept)[0])!, otherId: idByRef.get(refKeys(doubt.other)[0]) ?? null,
    })),
    merges,
    /** Fiches dont les capacités lues dans OpenStreetMap se contredisent : les nombres retirés. */
    withheld: incoherent.map(({ structure, withheld }) => {
      const values = (field: Claim["field"]) => withheld.filter((claim) => claim.field === field).map((claim) => claim.value);
      return {
        id: idByRef.get(refKeys(structure)[0])!, name: structure.name,
        refs: structure.references.filter((r) => r.source === "osm").map((r) => r.ref),
        capacite: values("capacite"), capaciteHiver: values("capaciteHiver"),
      };
    }).sort((a, b) => a.id.localeCompare(b.id)),
    decisions: followed,
    changes,
  };
}
