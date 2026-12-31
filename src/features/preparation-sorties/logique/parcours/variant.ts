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
import { anchor } from "./draft";
import { trackStamp } from "./prep";

type Variant = NonNullable<SavedOuting["variant"]>;

const rated = (rating: TrackRating | undefined) => !!rating && Object.values(rating).some(Boolean);

/** Ce que la personne a rattaché à la variante, et qui part avec elle. Les repères du fichier reviennent avec lui. */
export const variantHasWork = ({ prep, rating }: Variant) =>
  rated(rating) || !!prep && (!!prep.turn.checkpoint || !!prep.turn.limit || prep.checkpoints.some((point) => point.origin === "ajout"));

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

/**
 * La variante devient le plan principal, et inversement. Lieu, date, groupe et notes ne bougent pas ; les points de
 * décision restent rangés sous l'empreinte de leur trace. Les coches ne sont pas balayées : revenir en arrière les rend.
 */
export function swapVariant(outing: SavedOuting, mainGpx: ParsedGpx, variantGpx: ParsedGpx): SavedOuting {
  const { main, variant } = outing;
  if (!main || !variant || swapBlocked(outing)) return outing;
  const before = stamped(anchor(outing), main.text);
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
