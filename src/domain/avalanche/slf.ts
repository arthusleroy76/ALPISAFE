/**
 * Bulletin d'avalanche du SLF (Suisse et Liechtenstein) : lecture de la réponse GeoJSON et zone d'un point.
 * Rien n'est complété ni déduit. Licence et conditions : `docs/sources-et-licences.md`.
 * Type `Bulletin` et logique communes à tous les bulletins EAWS : `./common.ts`.
 */
import { bulletinAt, bulletinState, describeElevation, elevationRange, object, plainText, polygons, PROBLEMS, ASPECTS, LEVELS, list, text, time, type Bulletin } from "./common";

export type { Level, Rating, Problem, Bulletin } from "./common";
export { bulletinAt, bulletinState, describeElevation, plainText };

export const OFFICIAL_BULLETIN = "https://www.slf.ch/fr/bulletin-davalanches-et-situation-nivologique/";

const SUBDIVISIONS: Record<string, string> = { minus: "−", neutral: "=", plus: "+" };

/** `null` : la réponse n'a pas la forme attendue. Un bulletin sans validité ou sans zone est écarté. */
export function parseBulletins(body: unknown): Bulletin[] | null {
  const { type, features } = object(body);
  if (type !== "FeatureCollection" || !Array.isArray(features)) return null;
  return list(features).flatMap((feature) => {
    const properties = object(feature.properties);
    const valid = object(properties.validTime);
    const [validFrom, validTo] = [time(valid.startTime), time(valid.endTime)];
    const rings = polygons(feature.geometry);
    if (validFrom === null || validTo === null || !rings.length) return [];
    return [{
      id: text(properties.bulletinID), publishedAt: time(properties.publicationTime), validFrom, validTo, nextUpdate: time(properties.nextUpdate),
      regions: list(properties.regions).map((region) => text(region.name)).filter(Boolean),
      ratings: list(properties.dangerRatings).map((rating) => {
        const known = LEVELS[text(rating.mainValue)] ?? { level: null, word: "degré non reconnu" };
        const subdivision = known.level === null ? "" : (SUBDIVISIONS[text(object(object(rating.customData).CH).subdivision)] ?? "");
        return { ...known, subdivision, period: text(rating.validTimePeriod) || "all_day", elevation: describeElevation(rating.elevation) };
      }),
      problems: list(properties.avalancheProblems).map((problem) => ({
        type: Object.hasOwn(PROBLEMS, text(problem.problemType)) ? text(problem.problemType) : undefined,
        label: PROBLEMS[text(problem.problemType)] ?? "Problème non reconnu",
        period: text(problem.validTimePeriod) || "all_day",
        elevation: describeElevation(problem.elevation),
        elevationRange: elevationRange(problem.elevation),
        aspects: (Array.isArray(problem.aspects) ? problem.aspects : []).flatMap((aspect) => ASPECTS[text(aspect)] ?? []),
        text: plainText(problem.comment),
      })),
      rings,
    }];
  });
}
