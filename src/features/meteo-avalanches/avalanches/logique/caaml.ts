/**
 * Lecture des bulletins CAAML v6 : Euregio et Carinthie (avalanche.report), AINEVA, Val d'Aran (Lauegi).
 * Contours des micro-régions joints par `regionID` (CC0, `avalanches/donnees/eaws-regions*.json`).
 * Rien n'est complété ni déduit. Type `Bulletin` et logique communes à tous les bulletins EAWS : `./common.ts`.
 */
import { AINEVA_REGION_IDS, AINEVA_REGIONS, ARAN_SERVICE, OFFICIAL_AINEVA, OFFICIAL_ARAN } from "./aineva";
import { ASPECTS, describeElevation, elevationRange, LEVELS, list, object, plainText, PROBLEMS, text, time, type Bulletin, type Ring, type Section, type Service } from "./common";

export { bulletinAt, bulletinState } from "./common";
export type { Bulletin, Problem, Rating } from "./common";

export const OFFICIAL_BULLETIN = "https://avalanche.report";

/** Contours des micro-régions EAWS, par `regionID` (`avalanches/donnees/eaws-regions*.json`, licence CC0). */
export type Contours = Record<string, Ring[][]>;

/** Lit le fichier copié par `scripts/eaws-regions.mjs`. */
export function parseContours(file: unknown): Contours {
  const contours: Contours = {};
  for (const region of list(object(file).regions)) {
    const id = text(region.id);
    if (id && Array.isArray(region.rings)) contours[id] = region.rings as Ring[][];
  }
  return contours;
}

const SERVICES: Array<{ prefix: string } & Service> = [
  { prefix: "AT-07", name: "Service d’alerte avalanches de la province du Tyrol", url: OFFICIAL_BULLETIN },
  { prefix: "IT-32-BZ", name: "Service d’alerte avalanches de la province autonome de Bolzano", url: OFFICIAL_BULLETIN },
  { prefix: "IT-32-TN", name: "Service d’alerte avalanches de la province autonome de Trente", url: OFFICIAL_BULLETIN },
  { prefix: "AT-02", name: "Service d’alerte avalanches de Carinthie (Office du gouvernement provincial de Carinthie)", url: OFFICIAL_BULLETIN },
  ...AINEVA_REGION_IDS.map((id) => ({ prefix: id, name: AINEVA_REGIONS[id].producer, url: OFFICIAL_AINEVA })),
  { prefix: "ES-CT-L", name: ARAN_SERVICE, url: OFFICIAL_ARAN },
];

/** Un bulletin peut joindre des régions de plusieurs services (zones frontalières) : tous sont cités. */
function servicesFor(regionIds: string[]): Service[] {
  const found = new Map<string, Service>();
  for (const id of regionIds) {
    const known = SERVICES.find((service) => id.startsWith(service.prefix));
    if (known) found.set(known.name, { name: known.name, url: known.url });
  }
  return [...found.values()];
}

/** Quand une traduction échoue, le producteur publie son message d'erreur à la place du texte (vu le 27/12/2026, IT-25). */
const PRODUCER_ERROR = /⚠\s*Error|Incomplete joker sentence/i;
function published(value: unknown) {
  const read = plainText(value);
  return PRODUCER_ERROR.test(read) ? "Texte non disponible en français : lis le bulletin officiel." : read;
}

/** `null` : la réponse n'a pas la forme attendue. Un bulletin sans validité ou sans zone connue est écarté. */
export function parseCaaml(raw: unknown, contours: Contours): Bulletin[] | null {
  const { bulletins } = object(raw);
  if (!Array.isArray(bulletins)) return null;
  return list(bulletins).flatMap((bulletin) => {
    const valid = object(bulletin.validTime);
    const [validFrom, validTo] = [time(valid.startTime), time(valid.endTime)];
    const regionIds = list(bulletin.regions).map((region) => text(region.regionID)).filter(Boolean);
    const rings = regionIds.flatMap((id) => contours[id] ?? []);
    if (validFrom === null || validTo === null || !rings.length) return [];

    const activity = object(bulletin.avalancheActivity);
    const snowpack = object(bulletin.snowpackStructure);
    const tendency = list(bulletin.tendency)[0];
    const sections = [
      published(activity.comment) ? { heading: "Activité avalancheuse", text: published(activity.comment) } : null,
      published(snowpack.comment) ? { heading: "Manteau neigeux", text: published(snowpack.comment) } : null,
      tendency && published(tendency.highlights) ? { heading: "Tendance", text: published(tendency.highlights) } : null,
    ].filter((section): section is Section => section !== null);

    return [{
      id: text(bulletin.bulletinID), publishedAt: time(bulletin.publicationTime), validFrom, validTo, nextUpdate: time(bulletin.nextUpdate),
      regions: list(bulletin.regions).map((region) => text(region.name)).filter(Boolean),
      summary: published(activity.highlights) || undefined,
      attribution: servicesFor(regionIds),
      ratings: list(bulletin.dangerRatings).map((rating) => {
        const known = LEVELS[text(rating.mainValue)] ?? { level: null, word: "degré non reconnu" };
        return { ...known, subdivision: "", period: text(rating.validTimePeriod) || "all_day", elevation: describeElevation(rating.elevation) };
      }),
      problems: list(bulletin.avalancheProblems).map((problem) => ({
        type: Object.hasOwn(PROBLEMS, text(problem.problemType)) ? text(problem.problemType) : undefined,
        label: PROBLEMS[text(problem.problemType)] ?? "Problème non reconnu",
        period: text(problem.validTimePeriod) || "all_day",
        elevation: describeElevation(problem.elevation),
        elevationRange: elevationRange(problem.elevation),
        aspects: (Array.isArray(problem.aspects) ? problem.aspects : []).flatMap((aspect) => ASPECTS[text(aspect)] ?? []),
        text: published(problem.comment),
      })),
      sections,
      rings,
    }];
  });
}
