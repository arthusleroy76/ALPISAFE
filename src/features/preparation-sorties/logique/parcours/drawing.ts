/** Ce que le tracé à la main change dans une préparation, sans stockage ni écran. */
import { PLACE_NAME_MAX, trackStamp, type PrepPlace } from "@/features/preparation-sorties/logique/parcours/prep";
import type { SavedOuting } from "@/features/preparation-sorties/logique/sortie/saved";
import { DRAWN_NAME } from "@/features/preparation-sorties/logique/sortie/drawn";
import { readDecisions } from "./decisions";
import { withTrack } from "./draft";

/** Un lieu choisi dans la recherche ou sur la carte est gardé ; sinon le premier point devient le lieu. */
export function drawPlace(current: PrepPlace | null, first: { lat: number; lon: number }): PrepPlace {
  if (current?.kind === "lieu" || current?.kind === "carte") return current;
  const where = current?.kind === "massif" ? current.name.slice(0, PLACE_NAME_MAX) : "";
  return { kind: "carte", source: "carte", name: DRAWN_NAME, where, lat: first.lat, lng: first.lon, zoom: 12, url: null };
}

const counted = (count: number, one: string, many: string) => `${count} ${count > 1 ? many : one}`;

/**
 * Ce qui désigne les points de la trace jointe et ne suivra pas des points renumérotés. Les points nommés du tracé
 * restent : ils sont dans le fichier.
 */
export function drawingLosses(outing: SavedOuting): string[] {
  const added = outing.checkpoints.filter((point) => point.origin === "ajout").length;
  const track = outing.main ? trackStamp(outing.main.text) : "";
  const decisions = Object.values(readDecisions(outing.prep?.decisions)).filter((decision) => decision.track === track).length;
  return [
    added > 0 && counted(added, "point de passage ajouté", "points de passage ajoutés"),
    outing.nights.length > 0 && "les nuits placées sur la trace",
    outing.dayStarts.some((start, i) => start && (i || start !== outing.timing.start)) && "les heures de départ des jours suivants",
    !!outing.variant && "la variante",
    !!outing.planB.checkpoint && "le choix du point de demi-tour",
    decisions > 0 && `l’endroit sur la trace de ${counted(decisions, "point de décision", "points de décision")}`,
  ].filter((loss): loss is string => !!loss);
}

/** Vrai quand ce qui serait perdu est resté ce que la personne a accepté de perdre. */
export const sameLosses = (outing: SavedOuting, agreed: string[]) => drawingLosses(outing).join() === agreed.join();

/**
 * Le même tracé, complété des altitudes du relief. `before` : le texte lu au départ ; une autre trace ne bouge pas,
 * ni une préparation qui a gagné depuis quelque chose à perdre.
 */
export function withElevated(outing: SavedOuting, before: string, text: string, agreed: string[]): SavedOuting {
  const { main, prep } = outing;
  if (!main || !prep?.place || main.text !== before || !sameLosses(outing, agreed)) return outing;
  const next = withTrack(outing, { ...main, text }, prep.place);
  // Le tracé n'a pas bougé : ce qui demandait à être relu pour ce lieu le demande encore.
  return prep.basis.lieu ? { ...next, prep: { ...next.prep!, basis: { ...next.prep!.basis, lieu: prep.basis.lieu } } } : next;
}
