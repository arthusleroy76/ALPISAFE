/**
 * Ce qu'une alerte compare d'un bulletin d'avalanche : ses champs, jamais ses textes. Choix d'AlpiSafe (aucune règle
 * publiée sur ce qui mérite une alerte) : degré, sous-degré suisse, problèmes, orientations, altitudes, évolution
 * dans la journée, amendement français, bulletin apparu.
 */
import type { Bra } from "@/features/meteo-avalanches/avalanches/logique/bra";
import { elevationSide, type Bulletin } from "@/features/meteo-avalanches/avalanches/logique/common";

export type Digest = {
  publishedAt: number | null;
  /** `moment|côté de l'altitude|degré|sous-degré`. */
  degrees: string[];
  periods: string[];
  problems: string[];
  /** `problème|moment`. */
  moments: string[];
  /** `problème|orientation`. */
  aspects: string[];
  /** `problème ou degré|altitude`. */
  altitudes: string[];
  amended: boolean;
};
export type Field = "degre" | "sous-degre" | "problemes" | "orientations" | "altitudes" | "evolution" | "amende" | "paru";

export const DIGEST_LISTS = ["degrees", "periods", "problems", "moments", "aspects", "altitudes"] as const;

const unique = (values: string[]) => [...new Set(values)].sort();
type Degree = { level: number | null; subdivision: string; period: string; elevation?: string | null };
type Problem = { key: string; period: string; elevation: string | null; aspects: string[] };

function digest(publishedAt: number | null, degrees: Degree[], problems: Problem[], amended: boolean): Digest {
  return {
    publishedAt,
    degrees: unique(degrees.map((d) => [d.period, elevationSide(d.elevation) ?? d.elevation ?? "", d.level ?? "", d.subdivision].join("|"))),
    periods: unique(degrees.map((d) => d.period)),
    problems: unique(problems.map((p) => p.key)),
    moments: unique(problems.map((p) => `${p.key}|${p.period}`)),
    aspects: unique(problems.flatMap((p) => p.aspects.map((aspect) => `${p.key}|${aspect}`))),
    altitudes: unique([
      ...degrees.flatMap((d) => (d.elevation ? [`degré|${d.elevation}`] : [])),
      ...problems.flatMap((p) => (p.elevation ? [`${p.key}|${p.elevation}`] : [])),
    ]),
    amended,
  };
}

export const bulletinDigest = ({ publishedAt, ratings, problems }: Bulletin): Digest =>
  digest(publishedAt, ratings, problems.map((p) => ({ key: p.type ?? p.label, period: p.period, elevation: p.elevation, aspects: p.aspects })), false);

/** Les pentes citées par le BRA valent pour tout le bulletin, pas pour une situation. */
export function braDigest({ publishedAt, levels, aspects, amended, details }: Bra): Digest {
  const degrees = levels.flatMap(({ level, where, evolution }) => {
    const at = (value: number, period: string) => ({ level: value, subdivision: "", period, elevation: where });
    return evolution === null ? [at(level, "all_day")] : [at(level, "earlier"), at(evolution, "later")];
  });
  const situations = (details?.situations ?? []).map((s) => ({ key: s.type, period: "", elevation: null, aspects: [] }));
  const found = digest(publishedAt, degrees, situations, amended);
  return { ...found, aspects: unique(aspects.map((aspect) => `pentes|${aspect}`)) };
}

const same = (a: string[], b: string[]) => a.length === b.length && a.every((value, index) => value === b[index]);
const without = (values: string[], part: number) => unique(values.map((value) => value.split("|").filter((_, i) => i !== part).join("|")));

const MOMENTS: Record<string, string[]> = { all_day: ["earlier", "later"] };

/** Rang le plus haut, sous-degré suisse compris, par moment et par tranche d'altitude (`moment|tranche`). */
function ranks({ degrees }: Digest): Map<string, number> {
  const found = new Map<string, number>();
  for (const degree of degrees) {
    const [period, side, level, subdivision] = degree.split("|");
    if (!level) continue;
    const rank = Number(level) * 3 + (subdivision === "+" ? 1 : subdivision === "−" ? -1 : 0);
    // Un degré sans altitude vaut pour les deux tranches, un degré « toute la journée » pour les deux moments.
    for (const moment of MOMENTS[period] ?? [period]) {
      for (const band of side ? [side] : ["above", "below"]) found.set(`${moment}|${band}`, Math.max(rank, found.get(`${moment}|${band}`) ?? 0));
    }
  }
  return found;
}

/** Une tranche que l'ancien bulletin ne citait pas se compare à son plus haut degré du même moment, à zéro sans degré. */
function rises(before: Digest, after: Digest) {
  const was = ranks(before);
  const highest = (moment: string) => Math.max(0, ...[...was].filter(([key]) => key.startsWith(`${moment}|`)).map(([, rank]) => rank));
  return [...ranks(after)].some(([key, rank]) => rank > (was.get(key) ?? highest(key.split("|")[0])));
}

/** Un bulletin apparu avec un degré compte comme une hausse. */
export const hasDegree = (digest: Digest) => ranks(digest).size > 0;

/** `rose` : un degré ou un sous-degré est plus haut qu'avant ; cette alerte-là n'attend pas le lendemain. */
export function compareDigests(before: Digest, after: Digest): { fields: Field[]; rose: boolean } {
  // Quand le découpage de la journée ou la liste des problèmes change, le reste se compare sans lui.
  const sameDay = same(before.periods, after.periods);
  const sameProblems = same(before.problems, after.problems);
  const degrees = (d: Digest) => (sameDay ? d.degrees : without(d.degrees, 0));
  const levels = (d: Digest) => without(degrees(d), sameDay ? 3 : 2);
  const byProblem = (values: string[]) => (sameProblems ? values : without(values, 0));
  const fields: Field[] = [];
  if (!same(levels(before), levels(after))) fields.push("degre");
  else if (!same(degrees(before), degrees(after))) fields.push("sous-degre");
  if (!sameProblems) fields.push("problemes");
  if (!same(byProblem(before.aspects), byProblem(after.aspects))) fields.push("orientations");
  if (!same(byProblem(before.altitudes), byProblem(after.altitudes))) fields.push("altitudes");
  // La période d'un problème, quand la liste des problèmes est la même.
  if (!sameDay || (sameProblems && !same(before.moments, after.moments))) fields.push("evolution");
  if (after.amended && !before.amended) fields.push("amende");
  return { fields, rose: rises(before, after) };
}
