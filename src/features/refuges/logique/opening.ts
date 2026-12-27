/**
 * Période d'ouverture et réservation DÉCLARÉES dans OpenStreetMap (ODbL), lues par Overpass pour un refuge
 * de refuges.info. Une déclaration de contributeur, parfois ancienne : jamais un état du jour.
 */
import { haversineM } from "@/shared/trace/stats";

export type OsmHut = {
  id: number; type: "node" | "way" | "relation"; tourism: "alpine_hut" | "wilderness_hut";
  name: string | null; lat: number; lng: number;
  /** Jour de la dernière modification de l'objet, pas de la période elle-même. */
  modified: string | null;
  /** `reservation` : la valeur OSM telle quelle (« required », « yes », « members_only »…). */
  openingHours: string | null; reservation: string | null;
  website: string | null; reservationUrl: string | null;
};

/** Sans nom concordant, au-delà de cette distance on ne rapproche rien. */
const NEAR_M = 150;
/** Distance cherchée autour du refuge, pour les noms concordants. */
const NAMED_M = 300;

export const openingQuery = ({ lat, lng }: { lat: number; lng: number }) =>
  `[out:json][timeout:25];nwr(around:${NAMED_M},${Number(lat.toFixed(5))},${Number(lng.toFixed(5))})["tourism"~"^(alpine_hut|wilderness_hut)$"];out meta center;`;

type Raw = Record<string, unknown>;
const object = (value: unknown): Raw => (value && typeof value === "object" ? (value as Raw) : {});
const text = (value: unknown) => (typeof value === "string" ? value.trim() : "");

/** Premier lien https d'une valeur OSM (« a;b » permis), sans identifiants dans l'adresse. */
export function httpsLink(...values: unknown[]): string | null {
  for (const value of values.flatMap((v) => text(v).split(";"))) {
    try {
      const url = new URL(value.trim());
      if (url.protocol === "https:" && !url.username && !url.password) return url.href;
    } catch {
      // Adresse sans protocole ou mal écrite : pas de lien.
    }
  }
  return null;
}

function readElement(raw: unknown): OsmHut[] {
  const element = object(raw);
  const tags = object(element.tags);
  const { type, id } = element;
  const tourism = tags.tourism;
  const { lat, lon } = object(type === "node" ? element : element.center);
  if ((type !== "node" && type !== "way" && type !== "relation") || typeof id !== "number") return [];
  if ((tourism !== "alpine_hut" && tourism !== "wilderness_hut") || typeof lat !== "number" || typeof lon !== "number") return [];
  const day = text(element.timestamp).slice(0, 10);
  return [{
    id, type, tourism, lat, lng: lon,
    name: text(tags.name) || null,
    modified: /^\d{4}-\d{2}-\d{2}$/.test(day) ? day : null,
    openingHours: text(tags.opening_hours) || null,
    reservation: text(tags.reservation) || null,
    website: httpsLink(tags.website, tags["contact:website"]),
    reservationUrl: httpsLink(tags["reservation:website"], tags["website:reservation"]),
  }];
}

/**
 * `null` : réponse illisible ou incomplète. Overpass hors délai répond 200 avec une `remark` : une liste
 * tronquée pourrait cacher un second candidat, elle n'est pas utilisée.
 */
export function parseOsmHuts(json: unknown): OsmHut[] | null {
  const { elements, remark } = object(json);
  return Array.isArray(elements) && !text(remark) ? elements.flatMap(readElement) : null;
}

/** Mots qui ne distinguent pas un hébergement d'un autre. « Abri », « bivouac », « annexe » en disent un autre : gardés. */
const COMMON_WORDS = new Set(["refuge", "cabane", "gite", "chalet", "rifugio", "capanna", "hutte", "etape", "de", "du", "des", "d", "la", "le", "les", "l", "au", "aux"]);

export const distinctive = (name: string) =>
  name.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().split(/[^a-z0-9]+/).filter((word) => word && !COMMON_WORDS.has(word)).sort().join(" ");

/** Ni le nom ni la proximité ne suffisent entre deux natures : une cabane n'ouvre pas comme le refuge gardé voisin. */
function expectedTourism(kind: string): OsmHut["tourism"] | null {
  if (/non gardée/i.test(kind)) return "wilderness_hut";
  return /gardé|gîte/i.test(kind) ? "alpine_hut" : null;
}

/** Un seul candidat plausible, ou rien. Le nom concordant passe avant la distance. */
export function matchOsmHut(hut: { name: string; kind: string; lat: number; lng: number }, candidates: OsmHut[]): OsmHut | null {
  const at = { lat: hut.lat, lon: hut.lng };
  const around = candidates
    .map((osm) => ({ osm, distance: haversineM(at, { lat: osm.lat, lon: osm.lng }) }))
    .filter(({ distance }) => distance <= NAMED_M);
  const wanted = distinctive(hut.name);
  const nature = expectedTourism(hut.kind);
  const named = wanted ? around.filter(({ osm }) => osm.tourism === nature && osm.name && distinctive(osm.name) === wanted) : [];
  if (named.length) return named.length === 1 ? named[0].osm : null;
  const near = around.filter(({ distance }) => distance <= NEAR_M);
  return near.length === 1 && near[0].osm.tourism === nature ? near[0].osm : null;
}

const MONTHS = [
  { osm: "Jan", name: "janvier", days: 31 }, { osm: "Feb", name: "février", days: 29 }, { osm: "Mar", name: "mars", days: 31 }, { osm: "Apr", name: "avril", days: 30 },
  { osm: "May", name: "mai", days: 31 }, { osm: "Jun", name: "juin", days: 30 }, { osm: "Jul", name: "juillet", days: 31 }, { osm: "Aug", name: "août", days: 31 },
  { osm: "Sep", name: "septembre", days: 30 }, { osm: "Oct", name: "octobre", days: 31 }, { osm: "Nov", name: "novembre", days: 30 }, { osm: "Dec", name: "décembre", days: 31 },
];
const MONTH = `(${MONTHS.map((month) => month.osm).join("|")})`;
/** « Jun-Sep », « Jun 15-Sep 15 » ou « Jun 15-30 », suivi ou non de « 00:00-24:00 » (toute la journée). */
const RANGE = new RegExp(`^${MONTH}(?: (\\d{1,2}))?-(?:${MONTH}(?: (\\d{1,2}))?|(\\d{1,2}))(?::? 00:00-24:00)?$`);

/** Mois comptés de 0 à 11. Jours `null` : une période de mois entiers. */
export type Period = { from: number; fromDay: number | null; to: number; toDay: number | null; sameMonth: boolean };

function parseRange(part: string): Period | null {
  const match = RANGE.exec(part);
  if (!match) return null;
  const [, fromName, fromDay, toName = fromName, toDay, sameMonthDay] = match;
  const [from, to] = [fromName, toName].map((name) => MONTHS.findIndex((month) => month.osm === name));
  const start = fromDay === undefined ? null : Number(fromDay);
  const endText = toDay ?? sameMonthDay;
  const end = endText === undefined ? null : Number(endText);
  if ((start === null) !== (end === null)) return null;
  if (start !== null && end !== null) {
    if (start < 1 || start > MONTHS[from].days || end < 1 || end > MONTHS[to].days) return null;
    // « Jun 30-15 » : on ne devine pas ce que la personne a voulu écrire.
    if (sameMonthDay && end < start) return null;
  }
  return { from, fromDay: start, to, toDay: end, sameMonth: !!sameMonthDay };
}

/**
 * Seules les périodes de mois et de dates sont lues. Toute autre écriture (jours, heures, exceptions,
 * commentaires) donne `null` : le texte d'origine est alors montré tel quel.
 */
export function parseOpeningHours(raw: string): "always" | Period[] | null {
  if (raw.trim() === "24/7") return "always";
  const parts = raw.split(/[;,]/).map((part) => part.trim()).map(parseRange);
  return parts.every((part) => part !== null) ? parts : null;
}

const day = (value: number) => (value === 1 ? "1er" : String(value));

function writeFrench({ from, fromDay, to, toDay, sameMonth }: Period): string {
  const [a, b] = [MONTHS[from].name, MONTHS[to].name];
  if (fromDay === null || toDay === null) return `${/^[ao]/.test(a) ? "d’" : "de "}${a} à ${b}`;
  return `du ${day(fromDay)}${sameMonth ? "" : ` ${a}`} au ${day(toDay)} ${b}`;
}

/** L'écriture française. Les autres langues sont écrites dans `shared/i18n/refuges/texts.ts`. */
export function readOpeningHours(raw: string): string | null {
  const read = parseOpeningHours(raw);
  if (read === "always") return "toute l’année, à toute heure";
  return read && read.map(writeFrench).join(" ; ");
}
