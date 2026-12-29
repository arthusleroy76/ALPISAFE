/**
 * Ce que la personne note sur chaque membre du groupe. Ce sont des données sur des tiers : elles restent sur
 * l'appareil (`logique/sortie/on-device.ts`). Absent veut dire « non renseigné », jamais « sans expérience ».
 * Aucune valeur importée de `prep.ts`, qui lit ce champ.
 */
import { keepHolders } from "@/features/preparation-sorties/logique/sortie/checklist";
import { GRADE_MAX } from "@/features/preparation-sorties/logique/sortie/rating";
import { findScale, type ScaleId } from "@/features/preparation-sorties/logique/sortie/scales";
import type { SavedOuting } from "@/features/preparation-sorties/logique/sortie/saved";

export const SKILLS = ["exposed", "crampons", "rope", "crevasse", "dva"] as const;
export type Skill = (typeof SKILLS)[number];
export const ANSWERS = ["fait", "jamais"] as const;
export type Answer = (typeof ANSWERS)[number];
export const ROLES = ["trace", "corde", "alerte"] as const;
export type Role = (typeof ROLES)[number];
export const CLIMB_MAX = 20_000;
export const ALTITUDE_MAX = 9000;

export type PersonNotes = Partial<Record<Skill, Answer>> & { climbM?: number; altitudeM?: number; scale?: ScaleId; grade?: string; roles?: Role[] };
/** Une entrée par prénom de `details.participants`. */
export type Group = Record<string, PersonNotes>;

const record = (value: unknown) => (value && typeof value === "object" && !Array.isArray(value) ? value : {}) as Record<string, unknown>;
const metres = (value: unknown, max: number) => (Number.isInteger(value) && (value as number) >= 0 && (value as number) <= max ? (value as number) : undefined);

function readPerson(value: unknown): PersonNotes | null {
  const data = record(value);
  const person: PersonNotes = {};
  const climbM = metres(data.climbM, CLIMB_MAX);
  const altitudeM = metres(data.altitudeM, ALTITUDE_MAX);
  if (climbM !== undefined) person.climbM = climbM;
  if (altitudeM !== undefined) person.altitudeM = altitudeM;
  const scale = typeof data.scale === "string" ? findScale(data.scale as ScaleId)?.id : undefined;
  if (scale) person.scale = scale;
  if (typeof data.grade === "string" && data.grade) person.grade = data.grade.slice(0, GRADE_MAX);
  for (const skill of SKILLS) {
    const answer = ANSWERS.find((item) => item === data[skill]);
    if (answer) person[skill] = answer;
  }
  const roles = ROLES.filter((role) => Array.isArray(data.roles) && data.roles.includes(role));
  if (roles.length) person.roles = roles;
  return Object.keys(person).length ? person : null;
}

export function groupField(value: unknown): { group?: Group } {
  const entries = Object.entries(record(value)).flatMap(([name, notes]) => {
    const person = readPerson(notes);
    return person ? [[name, person] as const] : [];
  });
  return entries.length ? { group: Object.fromEntries(entries) } : {};
}

export const notesOf = (group: Group | undefined, name: string): PersonNotes => (group && Object.hasOwn(group, name) ? group[name] : {});

/** La sortie avec ce groupe, réduit aux prénoms notés : les réponses et le matériel d'un prénom retiré s'effacent. */
export function withGroup(source: SavedOuting, group: Group | undefined = source.prep?.group): SavedOuting {
  const checklist = keepHolders(source.checklist, source.details.participants);
  const outing = checklist === source.checklist ? source : { ...source, checklist };
  if (!outing.prep) return outing;
  const kept = groupField(Object.fromEntries(outing.details.participants.flatMap((name) => (group && Object.hasOwn(group, name) ? [[name, group[name]]] : []))));
  if (!outing.prep.group && !kept.group) return outing;
  const prep = { ...outing.prep };
  delete prep.group;
  return { ...outing, prep: { ...prep, ...kept } };
}

/** Une valeur à `undefined` efface le critère. */
export function withPerson(outing: SavedOuting, name: string, patch: PersonNotes): SavedOuting {
  const group = outing.prep?.group;
  return withGroup(outing, Object.fromEntries([...Object.entries(group ?? {}).filter(([other]) => other !== name), [name, { ...notesOf(group, name), ...patch }]]));
}
