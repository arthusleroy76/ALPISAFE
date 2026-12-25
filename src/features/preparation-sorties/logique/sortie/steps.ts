/**
 * Les étapes pour préparer une sortie, dans l'ordre d'un guide. On écrit seulement ce qu'il reste à renseigner :
 * jamais de score ni de « prêt », car AlpiSafe ne sait pas si la sortie est sûre.
 */
import type { Item } from "./checklist";
import type { Checkpoint } from "./checkpoints";
import { describeDate, parseDays, type Details } from "./details";
import type { Line } from "./pack";
import { PIECES } from "./party-check";
import type { Rating } from "./rating";
import type { Timing } from "./schedule";
import type { PlanB } from "./turnaround";

export const STEPS = [
  { id: "objectif", label: "Objectif" },
  { id: "conditions", label: "Conditions" },
  { id: "itineraire", label: "Itinéraire" },
  { id: "equipe", label: "Équipe" },
  { id: "fiche", label: "Fiche" },
] as const;
export type StepId = (typeof STEPS)[number]["id"];

export const STEP_PARAM = "etape";

/** Une valeur inconnue ouvre la première étape. */
export const parseStep = (value: string | null): StepId => STEPS.find((step) => step.id === value)?.id ?? "objectif";

const at = (step: StepId, move: number) => STEPS[STEPS.findIndex((item) => item.id === step) + move]?.id ?? null;
export const nextStep = (step: StepId) => at(step, 1);
export const previousStep = (step: StepId) => at(step, -1);

export type StepInput = {
  details: Details;
  rating: Rating;
  timing: Timing;
  checkpoints: Checkpoint[];
  planB: PlanB;
  checklist: Item[];
  pack: Line[];
};

const people = (count: number) => `${count} personne${count > 1 ? "s" : ""}`;

/** Ce qui n'est pas renseigné, par étape. Une liste vide ne veut pas dire que tout va bien. */
export function stepGaps({ details, rating, timing, checkpoints, planB, checklist, pack }: StepInput): Record<StepId, string[]> {
  const objectif = [
    !rating.activity && "Activité non précisée",
    !describeDate(details.date, details.date) && "Date de départ non précisée",
    parseDays(details.days) === null && "Nombre de jours à vérifier",
    !rating.grade && "Cotation non renseignée",
  ];
  const itineraire = [
    !timing.start && "Heure de départ non précisée",
    !checkpoints.length && "Aucun point de passage ajouté",
    !planB.checkpoint && "Aucun point de demi-tour choisi",
  ];
  const equipe = [
    !details.participants.length && "Aucun participant noté",
    ...PIECES.map((piece) => {
      const missing = details.participants.filter((name) => !details.checks[name]?.[piece.id]).length;
      const word = `${piece.short[0].toUpperCase()}${piece.short.slice(1)} non renseigné${piece.feminine ? "e" : ""}`;
      return missing > 0 && `${word} pour ${people(missing)}`;
    }),
    !checklist.length && "Checklist vide",
    !pack.length && "Sac sans objet",
  ];
  const keep = (items: (string | false)[]) => items.filter((item): item is string => item !== false && item !== "");
  return { objectif: keep(objectif), conditions: [], itineraire: keep(itineraire), equipe: keep(equipe), fiche: [] };
}
