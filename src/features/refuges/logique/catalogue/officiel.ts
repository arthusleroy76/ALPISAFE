/**
 * Ce que des organismes publics disent d'un lieu du catalogue. Leurs données restent une base à part
 * (`public/data/refuges-officiels/`), reliée par identifiant : le catalogue sous ODbL n'est ni modifié ni complété.
 * Une fausse liaison est pire qu'une liaison manquée.
 */
import { haversineM } from "@/shared/trace/stats";
import { WINTER_NAME } from "./duplicates";
import type { Structure } from "./structure";

export type OfficialId = "ign" | "trente" | "venetie" | "swisstopo";

export const OFFICIAL_SOURCES: Record<OfficialId, { name: string; producer: string; licence: string; licenceUrl: string; attribution: string }> = {
  ign: { name: "IGN, BD TOPO", producer: "IGN", licence: "Licence Ouverte 2.0", licenceUrl: "https://github.com/etalab/licence-ouverte/blob/master/LO.md", attribution: "IGN, BD TOPO" },
  trente: { name: "Province autonome de Trente, refuges et bivouacs", producer: "Provincia autonoma di Trento", licence: "CC0 1.0", licenceUrl: "https://creativecommons.org/publicdomain/zero/1.0/deed.fr", attribution: "Provincia autonoma di Trento" },
  venetie: { name: "Région de Vénétie, bivouacs et casere de montagne", producer: "Regione del Veneto", licence: "IODL 2.0", licenceUrl: "https://www.dati.gov.it/content/italian-open-data-license-v20", attribution: "Regione del Veneto" },
  swisstopo: { name: "swisstopo et Club Alpin Suisse, hébergements d’hiver", producer: "swisstopo, avec le Club Alpin Suisse", licence: "Opendata BY", licenceUrl: "https://www.swisstopo.admin.ch/en/terms-of-use-free-geodata-and-geoservices", attribution: "© swisstopo" },
};

/** Une fiche telle qu'un organisme la donne. */
export type Official = {
  source: OfficialId; ref: string; name: string | null;
  /** La nature telle que la source l'écrit, vide si elle n'en dit pas. */
  nature: string;
  altitude: number | null; lat: number; lng: number;
  /** Jour où la source dit avoir confirmé l'objet (IGN seulement). */
  confirmedOn: string | null;
  /** Jour des données. */
  date: string;
  url: string | null;
  /** La source le dit inutilisable. */
  unusable: boolean;
};

/** Ce qui est publié : la position est remplacée par sa distance à celle du catalogue. */
export type OfficialRecord = Omit<Official, "lat" | "lng"> & { distanceM: number };

/** `[ouest, sud, est, nord]` des fiches lues. */
export type OfficialIndex = {
  sources: ((typeof OFFICIAL_SOURCES)[OfficialId] & {
    id: OfficialId; dataDate: string; collectedOn: string; read: number; linked: number; bbox: [number, number, number, number];
  })[];
  cells: string[];
};

const LINK_M = 150;
const INCLUDED_M = 50;
/** Au-delà, ce n'est plus un candidat, même à relire. */
const AROUND_M = 300;
const SHARED_LETTERS = 4;

const plain = (name: string) => name.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().replaceAll("ß", "ss");

/** Types, organismes et articles : ils ne distinguent pas un lieu d'un autre. */
const COMMON = new Set([
  "refuge", "refugio", "rifugio", "rif", "cabane", "capanna", "chalet", "gite", "etape", "hutte", "huette", "baita",
  "abri", "bivouac", "bivacco", "biwak", "casera",
  "sac", "cas", "cai", "sat", "utoe", "dav", "oav", "alpenverein", "section",
  "de", "du", "des", "d", "la", "le", "les", "l", "au", "aux", "di", "del", "della", "dell", "delle", "dei", "degli",
  "al", "alla", "all", "ai", "da", "e", "ed", "et", "il", "lo", "gli", "der", "die", "das",
]);

export const officialName = (name: string) =>
  plain(name).split(/[^\p{L}\p{N}]+/u).filter((word) => word && !COMMON.has(word)).sort().join(" ");

const included = (a: string, b: string) => {
  const [one, two] = [a.split(" "), b.split(" ")];
  const [few, many] = one.length <= two.length ? [one, new Set(two)] : [two, new Set(one)];
  return few.every((word) => many.has(word)) && few.some((word) => word.length >= SHARED_LETTERS);
};

const BIVOUAC = /bivouac|bivacco|biwak/;
const HUT = /\b(refuge|rifugio)\b/;
const SHELTER = /\babri\b/;
/** Un local d'hiver, une annexe ou l'ancien bâtiment n'est pas le refuge voisin. */
const OTHER_BUILDING = /annexe|dependance|ancien|vieux|vieille|vecchi|ruine/;
const apart = (name: string) => [WINTER_NAME.test(name), OTHER_BUILDING.test(plain(name))].join();

/** La source et le catalogue parlent-ils de la même sorte de lieu ? */
function compatible(record: Official, structure: Structure): boolean {
  const theirs = plain(record.name ?? "");
  const ours = plain(structure.name ?? "");
  const nature = plain(record.nature);
  const bivouac = BIVOUAC.test(theirs) || BIVOUAC.test(nature);
  const hut = !bivouac && (/^(refuge|rifugio)/.test(nature) || HUT.test(theirs));
  const isBivouac = structure.category === "bivouac" || BIVOUAC.test(ours);
  const isHut = !isBivouac && (structure.category === "refuge" || HUT.test(ours));
  if ((bivouac && isHut) || (hut && isBivouac)) return false;
  // Un refuge gardé n'est pas l'abri d'à côté, et un « Abri » n'est pas le refuge.
  if (/^(refuge garde|rifugio)/.test(nature) && structure.category === "abri") return false;
  if (SHELTER.test(theirs) && !HUT.test(theirs) && isHut) return false;
  return apart(record.name ?? "") === apart(structure.name ?? "");
}

const namesOf = (structure: Structure) =>
  [structure.name, ...structure.otherNames.map((other) => other.name)].flatMap((name) => (name ? officialName(name) || [] : []));

export type Review = { record: Official; reason: string; candidates: { id: string; name: string | null; category: string; distanceM: number }[] };
/** `structure` : référence OpenStreetMap à relier, `null` pour ne jamais relier la fiche. */
export type OfficialDecision = { source: OfficialId; ref: string; structure: string | null };
export type Linking = {
  links: { structureId: string; record: Official; distanceM: number }[];
  review: Review[];
  /** Fiches nommées sans structure à moins de 300 m. */
  none: Official[];
  unnamed: Official[];
  /** Fiches que la relecture interdit de relier. */
  dismissed: Official[];
  decided: OfficialDecision[];
  /** La fiche ou la structure n'est plus là. */
  gone: OfficialDecision[];
};

const metresBetween = (record: Official, structure: Structure) =>
  haversineM({ lat: record.lat, lon: record.lng }, { lat: structure.lat, lon: structure.lng });
const candidate = (structure: Structure, metres: number) =>
  ({ id: structure.id, name: structure.name, category: structure.category, distanceM: Math.round(metres) });
const claimKey = (record: Official, id: string) => `${record.source} ${id}`;

/** Les liaisons relues à la main ; `rest` suit la règle ordinaire. */
function followDecisions(records: Official[], structures: Structure[], decisions: OfficialDecision[]) {
  const fiche = (entry: { source: OfficialId; ref: string }) => `${entry.source} ${entry.ref}`;
  const byFiche = new Map(records.map((record) => [fiche(record), record]));
  const byOsm = new Map(structures.flatMap((s) => s.references.filter((r) => r.source === "osm").map((r) => [r.ref, s] as const)));
  const handled = new Set<Official>();
  const forced: { decision: OfficialDecision; record: Official; structure: Structure }[] = [];
  const dismissed: Official[] = [];
  const decided: OfficialDecision[] = [];
  const gone: OfficialDecision[] = [];
  for (const decision of decisions) {
    const record = byFiche.get(fiche(decision));
    const structure = decision.structure === null ? null : byOsm.get(decision.structure);
    if (!record || structure === undefined) {
      gone.push(decision);
      continue;
    }
    handled.add(record);
    if (structure) forced.push({ decision, record, structure });
    else {
      dismissed.push(record);
      decided.push(decision);
    }
  }

  const taken = new Set(forced.map(({ record, structure }) => claimKey(record, structure.id)));
  const links: Linking["links"] = [];
  const review: Review[] = [];
  for (const { decision, record, structure } of forced) {
    const metres = metresBetween(record, structure);
    const shared = forced.filter((other) => claimKey(other.record, other.structure.id) === claimKey(record, structure.id)).length > 1;
    const reason = metres > AROUND_M ? "décision relue, structure à plus de 300 m" : shared ? "structure réclamée par plusieurs fiches" : null;
    if (reason) review.push({ record, reason, candidates: [candidate(structure, metres)] });
    else {
      links.push({ structureId: structure.id, record, distanceM: Math.round(metres) });
      decided.push(decision);
    }
  }
  return { rest: records.filter((record) => !handled.has(record)), taken, links, review, dismissed, decided, gone };
}

export function linkOfficial(records: Official[], structures: Structure[], decisions: OfficialDecision[] = []): Linking {
  const { rest, taken, links, review, dismissed, decided, gone } = followDecisions(records, structures, decisions);
  const unnamed = rest.filter((record) => !record.name);
  const studied = rest.filter((record) => record.name).map((record) => {
    const name = officialName(record.name!);
    const around = structures
      .filter((s) => Math.abs(s.lat - record.lat) < 0.005 && Math.abs(s.lng - record.lng) < 0.01)
      .map((structure) => {
        const metres = metresBetween(record, structure);
        const names = name ? namesOf(structure) : [];
        return { structure, metres, same: names.includes(name), part: names.some((other) => included(name, other)) };
      })
      .filter(({ metres }) => metres <= AROUND_M);
    const eligible = around.filter(({ structure, metres, same, part }) =>
      (same ? metres <= LINK_M : part && metres <= INCLUDED_M) && compatible(record, structure));
    return { record, around, eligible };
  });

  const claims = new Map<string, number>();
  for (const { record, eligible } of studied) {
    for (const { structure } of eligible) claims.set(claimKey(record, structure.id), (claims.get(claimKey(record, structure.id)) ?? 0) + 1);
  }

  const result: Linking = { links, review, none: [], unnamed, dismissed, decided, gone };
  for (const { record, around, eligible } of studied) {
    const [only] = eligible;
    const reserved = eligible.some(({ structure }) => taken.has(claimKey(record, structure.id)));
    if (!reserved && eligible.length === 1 && claims.get(claimKey(record, only.structure.id)) === 1) {
      result.links.push({ structureId: only.structure.id, record, distanceM: Math.round(only.metres) });
    } else if (!around.length) {
      result.none.push(record);
    } else {
      const reason = reserved ? "structure déjà prise par une décision"
        : eligible.length > 1 ? "plusieurs candidats"
        : eligible.length ? "structure réclamée par plusieurs fiches"
        : around.some((c) => c.same && !compatible(record, c.structure)) ? "même nom, autre sorte de lieu"
        : around.some((c) => c.same) ? "même nom, à plus de 150 m"
        : around.some((c) => c.part) ? "nom inclus, à plus de 50 m ou autre sorte de lieu"
        : "nom différent";
      const candidates = [...around].sort((a, b) => a.metres - b.metres)
        .map(({ structure, metres }) => candidate(structure, metres));
      result.review.push({ record, reason, candidates });
    }
  }
  return result;
}

/** L'une des listes lues porte-t-elle sur la zone de ce lieu ? Hors de là, ne rien trouver ne veut rien dire. */
export function covered(place: Pick<Structure, "countries" | "region" | "lat" | "lng">, index: OfficialIndex): boolean {
  if (place.countries.some((code) => code === "FR" || code === "CH" || code === "LI")) return true;
  if (place.region === "Vénétie") return true;
  // La région du catalogue réunit Trente et Bolzano : seule l'emprise de la liste de Trente les départage, à peu près.
  const trente = index.sources.find((source) => source.id === "trente");
  if (place.region !== "Trentin-Haut-Adige" || !trente) return false;
  const [west, south, east, north] = trente.bbox;
  return place.lat >= south && place.lat <= north && place.lng >= west && place.lng <= east;
}
