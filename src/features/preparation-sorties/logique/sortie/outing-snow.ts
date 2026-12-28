/**
 * La rubrique « Neige » de la synthèse : le départ et les altitudes d'enneigement du bulletin français, posés côte à côte.
 * Aucune comparaison en mots, aucune valeur absente remplacée. Phrases relues par l'avis montagne du 28/12/2026.
 */
import type { BraAnswer } from "@/features/meteo-avalanches/avalanches/donnees/bra-server";
import type { Bra } from "@/features/meteo-avalanches/avalanches/logique/bra";
import { outingSnowTexts as t } from "@/shared/i18n/fr-neige-synthese";

export type SnowRubric = {
  state: "known" | "not-loaded" | "none";
  facts: string[];
  /** Altitudes d'enneigement continu à tracer sur le profil. */
  lines: { north: number | null; south: number | null } | null;
};

type Input = {
  massif: number | null;
  answer: BraAnswer | null;
  /** Le départ n'est dans aucun contour de massif français. */
  outside: boolean;
  startElevation: number | null;
  now: number;
};

const day = (at: number) => new Intl.DateTimeFormat("fr-FR", { timeZone: "Europe/Paris", day: "numeric", month: "long", year: "numeric" }).format(at);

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
  facts.push(t.wholeMassif);
  return { facts, lines: north === null && south === null ? null : { north, south } };
}

export function snowRubric({ massif, answer, outside, startElevation, now }: Input): SnowRubric {
  const away = outside ? [t.outside] : [];
  const without = (state: SnowRubric["state"], fact: string): SnowRubric => ({ state, facts: [...away, fact], lines: null });
  if (!answer) {
    if (massif !== null) return without("not-loaded", t.notLoaded);
    return outside ? { state: "none", facts: away, lines: null } : without("not-loaded", t.chooseMassif);
  }
  if (answer.status === "failed") return without("none", t.failed);
  if (answer.status !== "ok" || now >= answer.bulletin.validTo) return without("none", t.noBulletin);
  const { facts, lines } = bulletinFacts(answer.bulletin, startElevation);
  return { state: "known", facts: [...away, ...facts], lines };
}
