/**
 * La rubrique « Neige » de la synthèse : le départ et les altitudes d'enneigement du bulletin français, posés côte à côte.
 * Aucune comparaison en mots, aucune valeur absente remplacée. Phrases relues par l'avis montagne du 28/12/2026.
 */
import type { BraAnswer } from "@/features/meteo-avalanches/avalanches/donnees/bra-server";
import { massifById, type Bra } from "@/features/meteo-avalanches/avalanches/logique/bra";
import { outingSnowTexts as t } from "@/shared/i18n/fr-neige-synthese";

export type SnowRubric = {
  state: "known" | "not-loaded" | "none";
  facts: string[];
  /** Altitudes d'enneigement continu à tracer sur le profil : seulement dans le massif du départ. */
  lines: { north: number | null; south: number | null } | null;
  /** Le massif du départ, quand un autre est choisi pour le bulletin. */
  propose: { id: number; name: string } | null;
};

type Input = {
  massif: number | null;
  answer: BraAnswer | null;
  /** Massif qui contient le départ ; `null` hors de tout contour, `undefined` tant qu'on ne le sait pas. */
  startMassif: number | null | undefined;
  startElevation: number | null;
  now: number;
};

const day = (at: number) => new Intl.DateTimeFormat("fr-FR", { timeZone: "Europe/Paris", day: "numeric", month: "long", year: "numeric" }).format(at);

/** `startElevation` à `null` hors du massif du bulletin : le départ n'est alors pas posé à côté des limites. */
function bulletinFacts(bulletin: Bra, startElevation: number | null) {
  const depth = bulletin.details?.depth;
  const date = bulletin.publishedAt ?? bulletin.writtenAt;
  const name = t.bulletin(bulletin.massif, date === null ? null : day(date));
  const [north, south] = [depth?.north ?? null, depth?.south ?? null];
  const facts: string[] = [];
  if (north !== null || south !== null) {
    const start = startElevation === null ? "" : `${t.start(Math.round(startElevation))} `;
    facts.push(`${start}${t.limits(name, north, south)}`);
  }
  for (const level of depth?.levels ?? []) {
    if (level.north !== null || level.south !== null) facts.push(t.level(level.altitude, level.north, level.south));
  }
  if (facts.length === 0) return { facts: [t.noDepth(name)], lines: null };
  if (depth && depth.at !== null) facts.splice(north === null && south === null ? 0 : 1, 0, t.measured(day(depth.at)));
  facts.push(t.wholeMassif);
  return { facts, lines: north === null && south === null ? null : { north, south } };
}

export function snowRubric({ massif, answer, startMassif, startElevation, now }: Input): SnowRubric {
  const startName = typeof startMassif === "number" ? (massifById(startMassif)?.name ?? null) : null;
  const propose = typeof startMassif === "number" && startName && massif !== startMassif ? { id: startMassif, name: startName } : null;
  const without = (state: SnowRubric["state"], ...facts: string[]): SnowRubric => ({ state, facts, lines: null, propose });
  const away = startMassif === null ? [t.outside] : [];
  if (!answer) {
    if (massif !== null) return without("not-loaded", ...away, t.notLoaded);
    return startMassif === null ? without("none", t.outside) : without("not-loaded", t.chooseMassif);
  }
  if (answer.status === "failed") return without("none", ...away, t.failed);
  if (answer.status !== "ok" || now >= answer.bulletin.validTo) return without("none", ...away, t.noBulletin);
  const { bulletin } = answer;
  const inside = startMassif === bulletin.massifId;
  const { facts, lines } = bulletinFacts(bulletin, inside ? startElevation : null);
  const elsewhere = startMassif === null ? [t.valuesOf(bulletin.massif)] : startName && !inside ? [t.startIn(startName, bulletin.massif)] : [];
  return { state: "known", facts: [...elsewhere, ...facts], lines: inside ? lines : null, propose };
}

/**
 * Étiquettes de l'axe des altitudes du profil : les limites d'abord, écartées si elles se chevauchent, puis les bornes du
 * tracé qui ne gênent pas. `y` rend la hauteur à l'écran d'une altitude.
 */
export function axisLabels(limits: number[], domain: [number, number], y: (altitude: number) => number, gap = 12) {
  const labels = [...new Set(limits)].map((altitude) => ({ altitude, y: y(altitude) })).sort((a, b) => a.y - b.y);
  if (labels.length === 2 && labels[1].y - labels[0].y < gap) {
    const middle = (labels[0].y + labels[1].y) / 2;
    labels[0].y = middle - gap / 2;
    labels[1].y = middle + gap / 2;
  }
  const bounds = domain.map((altitude) => ({ altitude, y: y(altitude) })).filter((bound) => labels.every((label) => Math.abs(label.y - bound.y) >= gap));
  return [...labels, ...bounds];
}
