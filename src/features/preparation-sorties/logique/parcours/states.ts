/** L'état de chaque étape : ouverte, renseignée ou validée par la personne sont trois choses différentes. Aucun pourcentage. */
import type { SavedOuting } from "@/features/preparation-sorties/logique/sortie/saved";
import { daysKey } from "@/features/preparation-sorties/logique/sortie/details";
import { longDate } from "@/features/meteo-avalanches/meteo/logique/briefing";
import { basisOf, CHECKABLE, EMPTY_PREP, PREP_STEPS, stepContent, checkMark, trackStamp, type Basis, type Night, type PrepStepId } from "./prep";

export type PrepState = "jamais" | "ouverte" | "plus-tard" | "renseignee" | "verifiee" | "a-revoir";
export type StepState = { state: PrepState; word: string; detail: string; reasons: string[] };
export type PrepStates = Record<PrepStepId, StepState>;

const WORDS: Record<Exclude<PrepState, "verifiee">, string> = { jamais: "", ouverte: "À compléter", "plus-tard": "À compléter", renseignee: "Renseignée", "a-revoir": "À revoir" };

const two = (value: number) => String(value).padStart(2, "0");
const dayMonth = new Intl.DateTimeFormat("fr-FR", { day: "numeric", month: "long" });
/** « le 23 décembre à 14 h 05 », à l'heure de l'appareil ; l'heure ne se coupe pas en fin de ligne. */
export function momentText(at: number): string {
  const date = new Date(at);
  return `le ${dayMonth.format(date).replace(/^1 /, "1er ")} à ${date.getHours()}\u00a0h\u00a0${two(date.getMinutes())}`;
}
/** La coche dit « tu l’as validée », rien sur la montagne. */
export const checkedText = (at: number) => `Validée par toi ${momentText(at)}.`;

/** « le samedi 2 janvier » ou « du … au … » ; vide sans date ni période. */
export function whenText(when: string): string {
  if (!when) return "";
  const [from, to] = when.split("/");
  return to ? `du ${longDate(from)} au ${longDate(to)}` : `le ${longDate(from)}`;
}

/** La date en tête de ligne : « Jeudi 24 décembre », « Du … au … ». */
export const dateTitle = (when: string) => whenText(when).replace(/^le /, "").replace(/^./, (first) => first.toLocaleUpperCase("fr-FR"));

export function hutFull({ hut, bookedFor }: Night): string {
  return `${hut.trim() || "Refuge"} : complet${bookedFor ? ` pour le ${longDate(bookedFor)}` : ""}.`;
}
export const isHutFull = (night: Night) => night.planned === true && night.booking === "complet";

const nowWhen = (when: string) => (!when ? "Ta date n’est plus fixée." : when.includes("/") ? `Tu prévois maintenant ${whenText(when)}.` : `Ta date est maintenant ${whenText(when)}.`);

function reasonsFor(outing: SavedOuting, step: PrepStepId): string[] {
  const prep = outing.prep ?? EMPTY_PREP;
  const now = basisOf(outing);
  const basis: Basis | undefined = prep.basis[step];
  const moved = !!basis?.place && basis.place !== now.place;
  const place = (what: string) => `${what} ${basis!.placeName}. Ton lieu est maintenant ${now.placeName}.`;
  switch (step) {
    case "lieu":
      return outing.main && moved ? [place("Trace importée pour")] : [];
    case "meteo": {
      const { read } = prep.weather;
      if (!read || !basis) return [];
      return [
        ...(moved ? [place("Prévision lue pour")] : []),
        ...(basis.when !== now.when ? [`Prévision lue pour le ${longDate(read.day)}. ${nowWhen(now.when)}`] : []),
      ];
    }
    case "conditions": {
      if (!prep.terrain.length || !basis) return [];
      return [
        ...(moved ? [place("Notes écrites pour")] : []),
        ...(basis.when && now.when && basis.when !== now.when ? [`Notes écrites pour ${whenText(basis.when)}. ${nowWhen(now.when)}`] : []),
      ];
    }
    case "organisation": {
      const { booking, bookedFor, hut } = prep.night;
      const within = !!prep.period && !outing.details.date && bookedFor >= prep.period.from && bookedFor <= prep.period.to;
      const other = (booking === "demandee" || booking === "confirmee") && !!bookedFor && bookedFor !== now.when && !within;
      const undated = (booking === "demandee" || booking === "confirmee") && !bookedFor && !!outing.details.date;
      return [
        ...(other ? [`Réservation notée pour le ${longDate(bookedFor)}. ${nowWhen(now.when)}`] : []),
        ...(undated ? ["Demande notée avant de fixer la date."] : []),
        ...(moved && (prep.access.trim() || hut.trim()) ? [place("Accès et refuge notés pour")] : []),
      ];
    }
    case "repli": {
      const written = moved && (prep.triggers.trim() || outing.planB.note.trim() || prep.decisions || outing.planB.limit) ? [place("Repli écrit pour")] : [];
      // La trace préparée compte pour tout le repli ; le jour et la durée, pour une heure limite ou un point de décision.
      const track = basis?.track && basis.track !== (outing.main ? trackStamp(outing.main.text) : "") ? ["La trace a changé depuis que tu as préparé le repli."] : [];
      if (!basis || !(prep.decisions || outing.planB.limit)) return [...written, ...track];
      return [
        ...written,
        ...track,
        ...(basis.when && basis.when !== now.when ? [`Heures limites et décisions notées pour ${whenText(basis.when)}. ${nowWhen(now.when)}`] : []),
        ...(basis.days !== undefined && basis.days !== daysKey(outing.details.days) ? ["Le nombre de jours de la sortie a changé depuis tes heures limites et points de décision."] : []),
      ];
    }
    default:
      return [];
  }
}

function detailFor(outing: SavedOuting, step: PrepStepId): string {
  const prep = outing.prep ?? EMPTY_PREP;
  const { when } = basisOf(outing);
  const written = stepContent(outing, step) !== null;
  switch (step) {
    case "lieu": return prep.place ? `${prep.place.name} · ${dateTitle(when || (outing.status === "faite" && outing.done?.on) || "") || "date pas encore fixée"}` : "Aucun lieu choisi.";
    case "meteo": {
      const { read } = prep.weather;
      if (read) return `Prévision lue pour le ${longDate(read.day)}.`;
      if (written) return "Note écrite, prévision pas encore lue.";
      return when ? "Date fixée, prévision pas encore lue." : "Prévision pas encore lue.";
    }
    case "conditions": return written ? `${prep.terrain.length} ${prep.terrain.length > 1 ? "notes" : "note"}.` : "Aucune note de terrain.";
    case "organisation": return isHutFull(prep.night) ? hutFull(prep.night) : written ? "Organisation notée." : "Rien de noté pour l’organisation.";
    case "repli": return written ? "Repli noté." : "Aucun repli noté.";
    case "relire": return outing.status === "faite" ? "Ce qui est noté." : "Ce qu’il reste à vérifier.";
  }
}

function stateOf(outing: SavedOuting, step: PrepStepId): StepState {
  const prep = outing.prep ?? EMPTY_PREP;
  const reasons = reasonsFor(outing, step);
  // Une sortie faite ne demande plus rien : ni « À revoir », ni « À compléter ».
  const done = outing.status === "faite";
  const as = (state: Exclude<PrepState, "verifiee">, detail = detailFor(outing, step)) => ({ state, word: WORDS[state], detail, reasons });
  if (reasons.length && !done) return as("a-revoir", reasons.join(" "));
  const full = !done && step === "organisation" && isHutFull(prep.night);
  if (step !== "relire" && !full && stepContent(outing, step) !== null) {
    const at = prep.checked[step];
    if (at === undefined || prep.checkedFor[step] !== checkMark(outing, step)) return as("renseignee");
    const date = new Date(at);
    return { state: "verifiee", word: `Validée le ${two(date.getDate())}/${two(date.getMonth() + 1)}`, detail: checkedText(at), reasons };
  }
  if (full) return as("ouverte");
  // « Relire » ne se remplit pas : rien n'annonce une fin.
  if (step === "relire") return as("jamais");
  if (done) return { state: "jamais", word: "Non noté", detail: "", reasons };
  return as(prep.later.includes(step) ? "plus-tard" : prep.visited.includes(step) ? "ouverte" : "jamais");
}

export const prepStates = (outing: SavedOuting): PrepStates =>
  Object.fromEntries(PREP_STEPS.map(({ id }) => [id, stateOf(outing, id)])) as PrepStates;

export function nextToDo(states: PrepStates): PrepStepId | null {
  return PREP_STEPS.find(({ id }) => id !== "relire" && states[id].state !== "renseignee" && states[id].state !== "verifiee")?.id ?? null;
}

/** Ce que « Valider et continuer » peut valider : une étape remplie, à valider, sans rien à revoir. */
export const canValidate = (outing: SavedOuting, step: PrepStepId) => outing.status !== "faite" && CHECKABLE.includes(step) && prepStates(outing)[step].state === "renseignee";
