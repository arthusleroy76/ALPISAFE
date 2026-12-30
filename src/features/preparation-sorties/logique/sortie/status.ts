import type { SavedOuting } from "./saved";

/** Où en est le projet : la personne le dit elle-même, AlpiSafe n'en déduit rien. */
export type OutingStatus = "preparation" | "reportee" | "annulee" | "faite";

const STATUSES: readonly OutingStatus[] = ["preparation", "reportee", "annulee", "faite"];

/** Absent ou inconnu : la sortie est en préparation, comme avant l'ajout de l'état. */
export const readStatus = (value: unknown): OutingStatus => STATUSES.find((status) => status === value) ?? "preparation";

export type Outcome = "new-date" | "no-date" | "cancel" | "draft";

/** Ce que devient l'état de la sortie selon l'issue choisie. L'annulation garde la date et tout le reste. */
export function applyOutcome(outcome: Outcome, now: { status: OutingStatus; date: string }, newDate = ""): { status: OutingStatus; date: string } {
  switch (outcome) {
    case "new-date": return { status: "preparation", date: newDate };
    case "no-date": return { status: "reportee", date: "" };
    case "cancel": return { status: "annulee", date: now.date };
    case "draft": return { status: now.status, date: now.date };
  }
}

/** Empreinte d'une sortie pour savoir si elle a changé : les textes GPX restent tels quels, le reste est écrit une fois. */
export type Snapshot = { main: string; variant: string | null; rest: string };

type Json = unknown;
/** Même écriture quel que soit l'ordre des clés ; ce qui est absent ou `undefined` n'existe pas. */
function stable(value: Json): string {
  if (Array.isArray(value)) return `[${value.map((item) => stable(item ?? null)).join(",")}]`;
  if (value && typeof value === "object") {
    const entries = Object.entries(value as Record<string, Json>).filter(([, item]) => item !== undefined).sort(([a], [b]) => (a < b ? -1 : 1));
    return `{${entries.map(([key, item]) => `${JSON.stringify(key)}:${stable(item)}`).join(",")}}`;
  }
  return JSON.stringify(value) ?? "null";
}

/** L'identifiant et l'heure d'enregistrement ne comptent pas : ils changent à chaque enregistrement. */
export function snapshotOf(outing: SavedOuting): Snapshot {
  const { main, variant } = outing;
  const rest = {
    ...outing,
    id: undefined,
    savedAt: undefined,
    editedAt: undefined,
    recordedAt: undefined,
    main: main && { fileName: main.fileName, demo: main.demo },
    variant: variant && { ...variant, text: undefined },
  };
  return { main: main?.text ?? "", variant: variant ? variant.text : null, rest: stable(rest) };
}

export const changedSince = (before: Snapshot, now: Snapshot) => before.main !== now.main || before.variant !== now.variant || before.rest !== now.rest;
