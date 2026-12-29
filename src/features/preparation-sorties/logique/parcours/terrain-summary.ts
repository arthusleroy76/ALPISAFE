/** Le résumé du terrain de la trace dans « Relire ». Ce qui manque est dit : rien de partiel ne passe pour entier. */
import { frTerrain as t } from "@/shared/i18n/fr-terrain";
import { formatDistance } from "@/shared/trace/format";
import { STEEP_SLOPE, type BulletinPart, type TrackTerrain } from "./terrain";

/** Une source n'a pas répondu, ou n'a répondu qu'en partie : la lecture est à vérifier, pas à classer. */
export function isIncomplete({ slopes, glaciers, bulletin }: TrackTerrain, day: string): boolean {
  if (slopes.status !== "ok" || slopes.unreadM > 0 || glaciers.failed.length || glaciers.truncated) return true;
  return !!bulletin && bulletin.day === day && (bulletin.silent.length > 0 || bulletin.status === "unreadable");
}

function slopesText(slopes: TrackTerrain["slopes"]): string[] {
  if (slopes.status !== "ok") return [slopes.status === "too-wide" ? t.slopesTooWide : t.slopesFailed];
  const unread = slopes.unreadM > 0 ? [t.unread(formatDistance(slopes.unreadM))] : [];
  const source = [t.slopesSource(slopes.stepM, slopes.resolutionM)];
  if (!slopes.total) return [...unread, unread.length ? t.noneSteepRead(STEEP_SLOPE) : t.noneSteep(STEEP_SLOPE), ...source];
  return [
    ...unread,
    t.steepTotal(slopes.total, formatDistance(slopes.steepM), STEEP_SLOPE),
    t.review.steepest(Math.max(...slopes.portions.map((portion) => portion.maxSlope))),
    t.above,
    ...source,
  ];
}

/** Un nom de glacier avec la source et l'année de son contour, quand la sortie les garde ; jamais devinées. */
function glaciersText({ asked, failed, truncated, border, uncoveredM, crossed, crossedTotal }: TrackTerrain["glaciers"]): string[] {
  const out: string[] = [];
  const answered = asked.filter((id) => !failed.includes(id));
  if (crossed.length) {
    const byName = new Map<string, TrackTerrain["glaciers"]["crossed"][number]>();
    for (const item of crossed) if (!byName.has(item.name || t.unnamed)) byName.set(item.name || t.unnamed, item);
    out.push(t.crossedNames([...byName].map(([name, item]) => `${name} (${t.outline(item.source, item.year)})`)));
  } else if (answered.length && !truncated) out.push(t.noneCrossed(answered.map((id) => t.sourceName[id])));
  if (crossedTotal > crossed.length) out.push(t.cut(crossedTotal - crossed.length, t.cutCrossed[0], t.cutCrossed[1]));
  if (failed.length) out.push(t.notRead(failed.map((id) => t.sourceName[id])));
  if (truncated) out.push(t.review.truncated);
  if (uncoveredM >= 1) out.push(t.uncoveredShort(formatDistance(uncoveredM)));
  if (border.length) out.push(t.border(border));
  return out;
}

function bulletinText(bulletin: BulletinPart | null, day: string): string[] {
  if (!bulletin) return [day ? t.dateAdded : t.noBulletinShort];
  if (bulletin.day !== day) return [t.otherDayShort];
  const { status, silent, outside, portionsTotal, uncomparedM, treeline } = bulletin;
  return [
    ...(portionsTotal ? [t.matchedCount(portionsTotal)] : []),
    ...(silent.length ? [t.silent(silent.join(", "))] : []),
    ...(outside.length ? [t.outsideShort([...new Set(outside.map((item) => item.source))].join(", "))] : []),
    ...(status === "no-bulletin" ? [t.none] : []),
    ...(status === "unreadable" ? [t.unreadable] : []),
    ...(uncomparedM >= 1 ? [t.uncomparedShort(formatDistance(uncomparedM))] : []),
    ...(treeline ? [t.treeline] : []),
  ];
}

export function terrainSummary(relief: TrackTerrain, day: string): string {
  return [...slopesText(relief.slopes), ...glaciersText(relief.glaciers), ...bulletinText(relief.bulletin, day)].join(" ");
}
