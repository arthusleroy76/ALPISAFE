/**
 * Le bulletin de Météo-France (BRA) mis sous la forme des autres bulletins pour le croisement avec une trace,
 * et son niveau pour un jour de sortie. Rien n'est ajouté : seules les pentes et altitudes que le bulletin cite sont reprises.
 */
import type { Bra } from "./bra";
import type { Bulletin, ElevationRange } from "./common";
import type { BulletinSource } from "./crossing";

const PARIS_DAY = new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Paris", year: "numeric", month: "2-digit", day: "2-digit" });
const dayOf = (instant: number) => PARIS_DAY.format(instant);

/** `describePlace` écrit « au-dessus de 2100 m » ou « en dessous de 2100 m » : seules ces deux formes donnent une altitude. */
function elevationOf(where: string | null): { range: ElevationRange; words: string } | null {
  const match = /^(au-dessus de|en dessous de) (\d+) m$/.exec(where ?? "");
  if (!match) return null;
  const meters = Number(match[2]);
  return { range: match[1] === "au-dessus de" ? { lower: meters, upper: null, treeline: false } : { lower: null, upper: meters, treeline: false }, words: `${match[1]} ${meters} m` };
}

/**
 * Le BRA donne les pentes les plus dangereuses sans altitude propre : celle retenue est la localisation du niveau le plus
 * élevé du bulletin, dite dans le libellé. Sans altitude exploitable, seule l'orientation compte.
 */
export function braAsBulletin(bra: Bra): Bulletin {
  const top = [...bra.levels].sort((a, b) => b.level - a.level)[0];
  const elevation = elevationOf(top?.where ?? null);
  const label = `Pentes citées par Météo-France${top ? ` (degré ${top.level}${elevation ? `, ${elevation.words}` : ""})` : ""}`;
  return {
    id: `bra-${bra.massifId}`, publishedAt: bra.publishedAt, writtenAt: bra.writtenAt, validFrom: bra.publishedAt ?? bra.writtenAt ?? 0, validTo: bra.validTo, nextUpdate: null,
    regions: [bra.massif], ratings: [],
    problems: bra.aspects.length ? [{ label, period: "all_day", elevation: elevation?.words ?? null, aspects: bra.aspects, text: "", elevationRange: elevation?.range ?? null }] : [],
    rings: [],
  };
}

export const braSource = (bra: Bra): BulletinSource => ({ name: "Météo-France", bulletins: [braAsBulletin(bra)], declared: true });

/**
 * Niveau maximal annoncé pour un jour (AAAA-MM-JJ, heure de Paris) : le jour de fin de validité pour le niveau du bulletin,
 * le jour de la tendance pour son niveau. Un autre jour, un bulletin expiré ou sans niveau : rien.
 */
export function braLevelForDay(bra: Bra, day: string, now: number): { day: string; level: number; publishedAt: number | null } | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(day) || now >= bra.validTo) return null;
  const level = day === dayOf(bra.validTo) ? bra.maxLevel : bra.trend?.day != null && day === dayOf(bra.trend.day) ? bra.trend.level : null;
  return level === null ? null : { day, level, publishedAt: bra.publishedAt };
}
