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
  /** `problème|orientation`. */
  aspects: string[];
  /** `problème ou degré|altitude`. */
  altitudes: string[];
  amended: boolean;
};
export type Field = "degre" | "sous-degre" | "problemes" | "orientations" | "altitudes" | "evolution" | "amende" | "paru";

export const DIGEST_LISTS = ["degrees", "periods", "problems", "aspects", "altitudes"] as const;

const unique = (values: string[]) => [...new Set(values)].sort();
type Degree = { level: number | null; subdivision: string; period: string; elevation?: string | null };
type Problem = { key: string; elevation: string | null; aspects: string[] };

function digest(publishedAt: number | null, degrees: Degree[], problems: Problem[], amended: boolean): Digest {
  return {
    publishedAt,
    degrees: unique(degrees.map((d) => [d.period, elevationSide(d.elevation) ?? d.elevation ?? "", d.level ?? "", d.subdivision].join("|"))),
    periods: unique(degrees.map((d) => d.period)),
    problems: unique(problems.map((p) => p.key)),
    aspects: unique(problems.flatMap((p) => p.aspects.map((aspect) => `${p.key}|${aspect}`))),
    altitudes: unique([
      ...degrees.flatMap((d) => (d.elevation ? [`degré|${d.elevation}`] : [])),
      ...problems.flatMap((p) => (p.elevation ? [`${p.key}|${p.elevation}`] : [])),
    ]),
    amended,
  };
}

export const bulletinDigest = ({ publishedAt, ratings, problems }: Bulletin): Digest =>
  digest(publishedAt, ratings, problems.map((p) => ({ key: p.type ?? p.label, elevation: p.elevation, aspects: p.aspects })), false);

/** Les pentes citées par le BRA valent pour tout le bulletin, pas pour une situation. */
export function braDigest({ publishedAt, levels, aspects, amended, details }: Bra): Digest {
  const degrees = levels.flatMap(({ level, where, evolution }) => {
    const at = (value: number, period: string) => ({ level: value, subdivision: "", period, elevation: where });
    return evolution === null ? [at(level, "all_day")] : [at(level, "earlier"), at(evolution, "later")];
  });
  const situations = (details?.situations ?? []).map((s) => ({ key: s.type, elevation: null, aspects: [] }));
  const found = digest(publishedAt, degrees, situations, amended);
  return { ...found, aspects: unique(aspects.map((aspect) => `pentes|${aspect}`)) };
}

const same = (a: string[], b: string[]) => a.length === b.length && a.every((value, index) => value === b[index]);
const without = (values: string[], part: number) => unique(values.map((value) => value.split("|").filter((_, i) => i !== part).join("|")));

/** Rang d'un degré, sous-degré suisse compris, par côté d'altitude. */
function ranks({ degrees }: Digest): Map<string, number> {
  const found = new Map<string, number>();
  for (const degree of degrees) {
    const [, side, level, subdivision] = degree.split("|");
    if (!level) continue;
    const rank = Number(level) * 3 + (subdivision === "+" ? 1 : subdivision === "−" ? -1 : 0);
    for (const key of [side, "max"]) found.set(key, Math.max(rank, found.get(key) ?? 0));
  }
  return found;
}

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
  if (!sameDay) fields.push("evolution");
  if (after.amended && !before.amended) fields.push("amende");
  const [was, now] = [ranks(before), ranks(after)];
  return { fields, rose: [...now].some(([key, rank]) => was.has(key) && rank > was.get(key)!) };
}
