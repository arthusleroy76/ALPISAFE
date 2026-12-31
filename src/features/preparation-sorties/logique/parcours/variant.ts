/**
 * La variante dans « Préparer » : l'échange avec le plan principal et ce qu'on demande avant de la perdre. À part de
 * `draft.ts`, chargé aussi par la page hors ligne.
 */
import type { SavedOuting } from "@/features/preparation-sorties/logique/sortie/saved";
import { checkpointsFromFile } from "@/features/preparation-sorties/logique/sortie/checkpoints";
import { swapRatings, type TrackRating } from "@/features/preparation-sorties/logique/sortie/rating";
import { swapPlans, type TrackPrep } from "@/features/preparation-sorties/logique/sortie/swap";
import type { ParsedGpx } from "@/shared/gpx/types";
import { sameValue } from "@/features/preparation-sorties/logique/sortie/merge";
import { buildProfile } from "@/shared/trace/profile";
import { DRAWN_FILE, isDrawnText } from "@/features/preparation-sorties/logique/sortie/drawn";
import { dropReliefBlock } from "@/shared/gpx/relief-block";
import { variantTexts as t } from "@/shared/i18n/fr-variante";
import { readDecisions } from "./decisions";
import { anchor } from "./draft";
import { CHECKABLE, trackStamp } from "./prep";

const rated = (rating: TrackRating | undefined) => !!rating && Object.values(rating).some(Boolean);

/**
 * Ce qui part avec la variante quand on la retire ou qu'on en met une autre, et rien d'autre. Les repères de son
 * fichier reviennent avec lui ; un tracé dessiné ici n'est dans aucun fichier.
 */
export function variantLosses({ main, variant, prep }: SavedOuting): string[] {
  if (!variant) return [];
  const added = variant.prep?.checkpoints.filter((point) => point.origin === "ajout").length ?? 0;
  const track = trackStamp(variant.text);
  const decisions = track === (main && trackStamp(main.text)) ? 0 : Object.values(readDecisions(prep?.decisions)).filter((decision) => decision.track === track).length;
  return [
    isDrawnText(variant.text) && t.lost.drawn(variant.fileName === DRAWN_FILE),
    added > 0 && t.lost.points(added),
    !!(variant.prep?.turn.checkpoint || variant.prep?.turn.limit) && t.lost.turn,
    rated(variant.rating) && t.lost.rating,
    decisions > 0 && t.lost.decisions(decisions),
  ].filter((loss): loss is string => !!loss);
}

/** Une réponse lente ne vaut que pour la sortie et la trace du moment où elle a été demandée. */
export const stillBeside = (asked: SavedOuting, now: SavedOuting | null): now is SavedOuting =>
  !!asked.main && !!now?.main && now.id === asked.id && dropReliefBlock(now.main.text) === dropReliefBlock(asked.main.text);

/** Le compte rendu parle de la trace suivie : ses heures « haut » et « retour » changeraient de sens. */
export const swapBlocked = ({ status, done }: SavedOuting) => status === "faite" || !!done?.report;

/** Les nuits désignent des points de la trace principale, et une trace mise de côté n'en garde pas. */
export const nightNames = ({ nights, checkpoints }: SavedOuting) => checkpoints.filter((point) => nights.includes(point.id)).map((point) => point.name);

/** Une préparation que le fichier redonne seul n'est pas gardée : l'aller-retour rend alors la sortie de départ. */
function fromFileAlone(prep: TrackPrep, gpx: ParsedGpx): boolean {
  const { checkpoints, tooFar } = checkpointsFromFile(buildProfile(gpx.segments), gpx.waypoints);
  return sameValue(prep, { checkpoints, tooFar, turn: { checkpoint: "", limit: "" } });
}

/** Une base de repli d'avant l'empreinte prend celle de la trace quittée, pour que l'étape demande à être relue. */
function stamped(outing: SavedOuting, text: string): SavedOuting {
  const repli = outing.prep?.basis.repli;
  if (!repli || repli.track !== undefined) return outing;
  return { ...outing, prep: { ...outing.prep!, basis: { ...outing.prep!.basis, repli: { ...repli, track: trackStamp(text) } } } };
}

/** Les coches de ces étapes valaient pour l'autre trace. */
function unchecked(outing: SavedOuting): SavedOuting {
  if (!outing.prep) return outing;
  const checked = { ...outing.prep.checked };
  const checkedFor = { ...outing.prep.checkedFor };
  for (const step of CHECKABLE) {
    delete checked[step];
    delete checkedFor[step];
  }
  return { ...outing, prep: { ...outing.prep, checked, checkedFor } };
}

/**
 * La variante devient le plan principal, et inversement. Lieu, date, groupe et notes ne bougent pas ; les points de
 * décision restent rangés sous l'empreinte de leur trace.
 */
export function swapVariant(outing: SavedOuting, mainGpx: ParsedGpx, variantGpx: ParsedGpx): SavedOuting {
  const { main, variant } = outing;
  if (!main || !variant || swapBlocked(outing)) return outing;
  const before = unchecked(stamped(anchor(outing), main.text));
  const plans = swapPlans(before, variant.prep, variantGpx);
  const ratings = swapRatings(before.rating, variant.rating);
  return {
    ...before,
    ...plans.next,
    rating: ratings.main,
    nights: [],
    main: { fileName: variant.fileName, text: variant.text, demo: variant.demo ?? false },
    variant: {
      fileName: main.fileName,
      text: main.text,
      ...(main.demo && { demo: true }),
      ...(!fromFileAlone(plans.kept, mainGpx) && { prep: plans.kept }),
      ...(rated(ratings.variant) && { rating: ratings.variant }),
    },
  };
}

/** L'échange de ce qui a été vu à l'écran : rien ne bouge si la sortie, une trace ou les nuits ont changé depuis. */
export function swapIfUnchanged(now: SavedOuting, seen: SavedOuting, mainGpx: ParsedGpx, variantGpx: ParsedGpx): SavedOuting {
  const same = stillBeside(seen, now) && now.variant?.text === seen.variant?.text && sameValue(now.nights, seen.nights);
  return same ? swapVariant(now, mainGpx, variantGpx) : now;
}
