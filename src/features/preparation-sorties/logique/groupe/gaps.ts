/**
 * Ce que la sortie appelle et ce qui n'est noté pour personne. Seul module du groupe que « Relire » charge : des
 * nombres sans prénom, et rien tant que rien n'est noté.
 */
import { glacierCrossing, reliefFor } from "@/features/preparation-sorties/logique/dangers/shown";
import type { SavedOuting } from "@/features/preparation-sorties/logique/sortie/saved";
import { parseGpx } from "@/shared/gpx/parse";
import type { GradeEntry } from "@/shared/gpx/types";
import { frGroupeRelire as t } from "@/shared/i18n/fr-groupe-relire";
import { notesOf, ROLES, type PersonNotes, type Role, type Skill } from "./group";

export type Criterion = Skill | "climb" | "altitude" | "grade";

export function isNoted(person: PersonNotes, id: Criterion): boolean {
  if (id === "climb") return person.climbM !== undefined;
  if (id === "altitude") return person.altitudeM !== undefined;
  if (id === "grade") return !!person.grade?.trim();
  return !!person[id];
}

let copied: { text: string; grades: GradeEntry[] } | null = null;

/** Les cotations de la fiche camptocamp gardée avec la trace, telles qu'écrites. La dernière trace lue est retenue. */
function copiedGrades(text: string): GradeEntry[] {
  if (copied?.text !== text) {
    let grades: GradeEntry[] = [];
    try {
      const origin = parseGpx(text).origin;
      if (origin?.source === "c2c") grades = origin.grades;
    } catch {
      // Trace illisible : elle n'apporte aucune cotation.
    }
    copied = { text, grades };
  }
  return copied.grades;
}

/** T4 à T6 sur l'échelle de randonnée du CAS seulement, saisie ou lue sur camptocamp. */
function demandingHike({ rating, main }: SavedOuting): boolean {
  const high = (grade: string) => /^\s*T\s*[456]/i.test(grade);
  if (rating.activity !== "randonnee") return false;
  return (rating.scale === "cas-rando" && high(rating.grade)) || (!!main && copiedGrades(main.text).some(({ scale, value }) => scale === "T (CAS)" && high(value)));
}

/** Les critères que la sortie appelle. `glacier` et `steep` viennent du terrain lu. */
export function calledBy(outing: SavedOuting) {
  const relief = reliefFor(outing);
  const glacier = glacierCrossing(relief);
  const { activity } = outing.rating;
  const slopes = relief?.slopes;
  const roped = activity === "alpinisme" || activity === "escalade" || activity === "via-ferrata";
  return {
    relief,
    glacier,
    steep: slopes?.status === "ok" && slopes.total > 0 && activity !== "escalade" && activity !== "via-ferrata",
    slopesPartial: !!slopes && (slopes.status !== "ok" || (!slopes.total && slopes.unreadM > 0)),
    /** À ski, sans condition de terrain ni de trace. */
    ski: activity === "ski",
    rope: roped || glacier === true || (glacier === undefined && (activity === "ski" || !activity)),
    exposed: roped ? activity : demandingHike(outing) ? ("randonnee" as const) : null,
  };
}

export function roleNames(outing: SavedOuting, role: Role): string[] {
  return outing.details.participants.filter((name) => notesOf(outing.prep?.group, name).roles?.includes(role));
}

export function facingReview(outing: SavedOuting): string | null {
  const { group } = outing.prep ?? {};
  const { participants } = outing.details;
  if (!group || !participants.length) return null;
  const { glacier, steep, ski, rope, exposed } = calledBy(outing);
  const asked: Criterion[] = [
    "climb", "altitude",
    ...(outing.rating.activity ? (["grade"] as const) : []),
    ...(glacier ? (["rope", "crevasse"] as const) : []),
    ...(ski || steep ? (["dva"] as const) : []),
    ...(steep ? (["crampons"] as const) : []),
    ...(exposed ? (["exposed"] as const) : []),
  ];
  const absent = asked.flatMap((id) => {
    const count = participants.filter((name) => !isNoted(notesOf(group, name), id)).length;
    return count ? [t.item(t.about[id], count, participants.length)] : [];
  });
  const roles = ROLES.filter((role) => (role !== "corde" || rope) && !roleNames(outing, role).length).map((role) => t.roleNames[role]);
  const text = [
    glacier && absent.length > 0 && t.glacier,
    absent.length > 0 && t.missing(absent.join(", ")),
    roles.length > 0 && t.roles(roles.join(", ")),
  ].filter(Boolean).join(" ");
  return text || null;
}

/** Le bloc est facultatif : tant que rien n'est noté, « Relire » ne le dit qu'en une phrase. */
export const nothingNoted = (outing: SavedOuting): boolean => !outing.prep?.group && outing.details.participants.length > 0;

/** Le matériel, en nombres sans prénom ; rien quand il n'y a rien à compter. Une checklist toute cochée ne vaut pas validation. */
export function kitReview(outing: SavedOuting): string | null {
  const { checklist } = outing;
  const { participants, checks } = outing.details;
  const open = checklist.filter((item) => !item.done).length;
  const unheld = checklist.some((item) => item.holders) ? checklist.filter((item) => !item.holders).length : 0;
  const { ski, steep } = participants.length ? calledBy(outing) : { ski: false, steep: false };
  const undeclared = ski || steep ? participants.filter((name) => checks[name]?.dva !== "declare").length : 0;
  const text = [open > 0 && t.kit.open(open), unheld > 0 && t.kit.unheld(unheld), undeclared > 0 && t.kit.dva(undeclared, participants.length)];
  return text.filter(Boolean).join(" ") || null;
}
