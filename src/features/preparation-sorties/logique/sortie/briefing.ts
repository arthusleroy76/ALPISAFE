/**
 * Les deux rubriques de relecture avant de partir : « Ce qui a changé » (glaciers) et « À vérifier ».
 * Même calcul pour la fiche imprimable et pour l'écran : un seul endroit décide des textes.
 */
import { fr } from "@/shared/i18n/fr";
import { frAtelier } from "@/shared/i18n/fr-atelier";
import { describeGlacierChanges, type GlacierChanges, type GlacierData, type InventoryId } from "@/features/climat-glaciers/glacier-changes";
import type { ParsedGpx } from "@/shared/gpx/types";
import { isOld, sourceDay, modifiedLabel } from "@/features/itineraires/logique/routes";
import { parseDays, type Details } from "./details";
import { describeRating, type Rating } from "./rating";
import type { PlanB } from "./turnaround";

export type Briefing = { changes: GlacierChanges; toVerify: string[] };

/** Les sources à citer sous la liste : seulement celles des inventaires qui y ont une ligne. */
export const glacierSources = (inventories: InventoryId[]): string[] =>
  inventories.flatMap((id) => (id === "suisse" ? [fr.sheet.glaciers.source, fr.sheet.glaciers.frontsSource] : [fr.sheet.glaciers.southTyrolSource]));

/** Les lignes manquantes, dans l'ordre où la personne les retrouve dans les étapes précédentes. */
export function buildBriefing({
  gpx,
  rating,
  details,
  planB,
  madeOn,
  glaciers,
}: {
  gpx: ParsedGpx;
  rating: Rating;
  details: Details;
  planB: PlanB;
  /** Jour de fabrication, « AAAA-MM-JJ ». */
  madeOn: string;
  /** `null` quand les contours n'ont pas (encore) pu être lus, ou hors des zones de glaciers lues : le Briefing le dit, sans en inventer un. */
  glaciers: GlacierData[] | null;
}): Briefing {
  const thisYear = Number(madeOn.slice(0, 4));
  const shown = describeRating(rating, thisYear);
  const changes = describeGlacierChanges(gpx, glaciers);

  const toVerify: string[] = [];
  if (!rating.grade.trim()) toVerify.push(fr.sheet.verify.noRating);
  else if (!rating.source.trim()) toVerify.push(fr.sheet.verify.noSource);
  if (shown.old) toVerify.push(shown.old);
  if (shown.warning) toVerify.push(shown.warning);
  if (gpx.warnings.some((warning) => warning.code === "no-elevation")) toVerify.push(frAtelier.gpxWarnings["no-elevation"]);
  if (gpx.warnings.some((warning) => warning.code === "partial-elevation")) toVerify.push(frAtelier.gpxWarnings["partial-elevation"]);
  if (gpx.origin) {
    const day = (value: string) => sourceDay(value) ?? value;
    toVerify.push(
      !gpx.origin.modified
        ? fr.sheet.verify.originNoDate
        : isOld(gpx.origin.modified, thisYear)
          ? gpx.origin.source === "off"
            ? fr.sheet.verify.originPublicOld(modifiedLabel("off", gpx.origin.id, day(gpx.origin.modified)))
            : fr.sheet.verify.originModifiedOld(day(gpx.origin.modified))
          : gpx.origin.source === "off"
            ? fr.sheet.verify.originPublic(modifiedLabel("off", gpx.origin.id, day(gpx.origin.modified)))
            : fr.sheet.verify.originModified(day(gpx.origin.modified)),
    );
  }
  if (parseDays(details.days) === null) toVerify.push(fr.sheet.verify.unreadableDays);
  if (!details.date.trim()) toVerify.push(fr.sheet.verify.noDate);
  if (!planB.checkpoint) toVerify.push(fr.sheet.verify.noTurnaround);

  return { changes, toVerify };
}
