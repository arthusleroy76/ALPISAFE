/**
 * Ce que la course demande à côté de ce qui est noté : les dix règles de la section 3 de
 * `docs/audit/2026-12-28-avis-expert-dangers.md`. Des faits et des manques. Ni moyenne, ni score, ni tri des personnes.
 */
import { GRADE_SCALES } from "@/features/itineraires/logique/grade-scales";
import { parseDays } from "@/features/preparation-sorties/logique/sortie/details";
import type { SavedOuting } from "@/features/preparation-sorties/logique/sortie/saved";
import { findScale } from "@/features/preparation-sorties/logique/sortie/scales";
import type { ParsedGpx } from "@/shared/gpx/types";
import { frGroupe as t } from "@/shared/i18n/fr-groupe";
import { frGroupeRelire } from "@/shared/i18n/fr-groupe-relire";
import { computeStats } from "@/shared/trace/stats";
import { formatElevation } from "@/shared/trace/format";
import { calledBy, roleNames, type Criterion } from "./gaps";
import { notesOf, ROLES, type PersonNotes, type Skill } from "./group";

type Go = "lieu" | "terrain";
/** `noted` : « prénom : valeur », dans l'ordre du groupe. `missing` : la phrase du manque, ou `null`. */
export type Row = { id: string; course?: string; missing: string | null; note?: string; noted: string[]; go?: Go; source?: Source };
type Source = { label: string; url: string };

/** Le tracé lu : `undefined` pas encore, `null` illisible. */
export type Track = ParsedGpx | null | undefined;

const valueOf: Record<Criterion, (person: PersonNotes, courseScale: string) => string | null> = {
  ...(Object.fromEntries((["exposed", "crampons", "rope", "crevasse", "dva"] as const).map((skill) => [skill, (person: PersonNotes) => (person[skill] ? t.answers[person[skill]] : null)])) as Record<Skill, (person: PersonNotes) => string | null>),
  climb: (person) => (person.climbM === undefined ? null : formatElevation(person.climbM)),
  altitude: (person) => (person.altitudeM === undefined ? null : formatElevation(person.altitudeM)),
  grade: ({ grade, scale }, courseScale) => {
    if (!grade?.trim()) return null;
    if (!scale || scale === courseScale) return grade.trim();
    // Sans cotation saisie pour la course, rien n'est comparé : le référentiel de la personne est seulement dit.
    return courseScale ? t.otherScale(grade.trim(), findScale(scale)!.label) : `${grade.trim()} (${findScale(scale)!.label})`;
  },
};

function row(outing: SavedOuting, id: Criterion, course: string | undefined): Row {
  const names = outing.details.participants;
  const read = names.map((name) => ({ name, value: valueOf[id](notesOf(outing.prep?.group, name), outing.rating.scale) }));
  const absent = read.filter(({ value }) => value === null).length;
  return {
    id,
    ...(course && { course }),
    missing: absent ? t.nothingNoted(absent, names.length, frGroupeRelire.about[id]) : null,
    noted: read.flatMap(({ name, value }) => (value === null ? [] : [t.notedAs(name, value)])),
  };
}

const lack = (id: string, course: string, go?: Go): Row => ({ id, course, missing: null, noted: [], ...(go && { go }) });

function highest(track: ParsedGpx): number | null {
  let high: number | null = null;
  for (const segment of track.segments) for (const { ele } of segment.points) if (ele !== null && (high === null || ele > high)) high = ele;
  return high;
}

function trackRows(outing: SavedOuting, track: Track): Row[] {
  if (!outing.main) return [lack("track", t.lack.track, "lieu"), row(outing, "climb", undefined), row(outing, "altitude", undefined)];
  const unread = track === undefined ? lack("track", t.lack.reading) : track === null ? lack("track", t.lack.unreadable, "lieu") : null;
  const stats = track ? computeStats(track.segments) : null;
  const climb = stats ? stats.ascentM : null;
  const high = track ? highest(track) : null;
  const partial = stats?.elevation === "partial";
  return [
    ...(unread ? [unread] : climb === null || high === null ? [lack("elevation", t.lack.elevation, "lieu")] : []),
    row(outing, "climb", climb === null ? undefined : t.climbCourse(formatElevation(climb), parseDays(outing.details.days) ?? 1, partial)),
    row(outing, "altitude", high === null ? undefined : t.altitudeCourse(formatElevation(high), partial)),
  ];
}

function terrainRows(outing: SavedOuting): Row[] {
  const { relief, glacier, steep, slopesPartial, ski } = calledBy(outing);
  const dva = ski ? [{ ...row(outing, "dva", t.ski.text), source: t.ski.source }] : [];
  if (!outing.main) return dva;
  if (!relief) return [...dva, lack("terrain", outing.prep?.relief ? t.lack.stale : t.lack.terrain, "terrain")];
  return [
    ...dva,
    ...(glacier ? [row(outing, "rope", frGroupeRelire.glacier), row(outing, "crevasse", undefined)] : glacier === undefined ? [lack("glacier", t.lack.glacier, "terrain")] : []),
    ...(steep ? [...(ski ? [] : [row(outing, "dva", t.steep)]), row(outing, "crampons", ski ? t.steep : undefined)] : slopesPartial ? [lack("slopes", t.lack.slopes, "terrain")] : []),
  ];
}

/** Les cotations de la fiche camptocamp, chacune avec le nom de son échelle. */
function copiedRows(track: Track): Row[] {
  const origin = track?.origin;
  if (origin?.source !== "c2c" || !origin.grades.length) return [];
  const list = origin.grades.map(({ scale, value }) => `${value} (${Object.hasOwn(GRADE_SCALES, scale) ? GRADE_SCALES[scale].name : scale})`).join(", ");
  return [{ ...lack("c2c-grades", t.copiedGrades(list)), source: { label: t.copiedSource, url: origin.pageUrl } }];
}

function gradeRows(outing: SavedOuting, track: Track): Row[] {
  const { activity, scale, grade } = outing.rating;
  const copied = copiedRows(track);
  if (!activity) return [...copied, lack("activity", t.lack.activity, "lieu")];
  const known = scale ? findScale(scale) : null;
  const course = known && grade.trim() ? t.gradeCourse(grade.trim(), known.label) : null;
  return [...copied, ...(course || copied.length ? [] : [lack("no-grade", t.lack.grade, "lieu")]), row(outing, "grade", course ?? undefined)];
}

function sizeRow({ rating, details }: SavedOuting): Row {
  const cited = rating.activity === "alpinisme" || rating.activity === "randonnee" ? t.size[rating.activity] : null;
  return { ...lack("size", t.count(details.participants.length)), ...(cited && { note: cited.text, source: cited.source }) };
}

export function facing(outing: SavedOuting, track: Track): Row[] {
  if (!outing.details.participants.length) return [];
  const { exposed, rope } = calledBy(outing);
  return [
    sizeRow(outing),
    ...trackRows(outing, track),
    ...gradeRows(outing, track),
    ...terrainRows(outing),
    ...(exposed ? [{ ...row(outing, "exposed", t.exposed[exposed]), ...(exposed === "randonnee" && { source: t.hikeSource }) }] : []),
    ...ROLES.flatMap((role): Row[] => {
      const names = roleNames(outing, role);
      // La corde ne manque que là où la course l'appelle ; un rôle noté reste affiché.
      if (!names.length && role === "corde" && !rope) return [];
      return [{ id: `role-${role}`, missing: names.length ? null : t.noRole[role], noted: names.length ? [t.role(t.roles[role], names.join(", "))] : [] }];
    }),
  ];
}
