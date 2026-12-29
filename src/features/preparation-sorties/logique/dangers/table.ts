/** Les quatorze dangers et quand les montrer : docs/audit/2026-12-28-avis-expert-dangers.md, section 1. Dans le doute, montre. */
import type { Period } from "@/features/preparation-sorties/logique/parcours/prep";
import { seasonOfDate, type ReminderSeason } from "@/features/preparation-sorties/logique/sortie/reminder";
import { ACTIVITIES, type ActivityId } from "@/features/preparation-sorties/logique/sortie/rating";

/** Dits aussi sur « Relire », qui ne charge pas les fiches. */
export const DANGERS_HEAD = { title: "Dangers à regarder", notAll: "Liste non complète. Un danger non affiché peut exister.", cards: "Lire les fiches à l’étape Conditions" };

type Rule = Partial<Record<ActivityId, readonly ReminderSeason[]>>;
const ALL: readonly ReminderSeason[] = ["hiver", "printemps", "ete-automne"];
const WINTER_SPRING: readonly ReminderSeason[] = ["hiver", "printemps"];
const SPRING_AUTUMN: readonly ReminderSeason[] = ["printemps", "ete-automne"];

const on = (seasons: readonly ReminderSeason[], ...activities: ActivityId[]): Rule => Object.fromEntries(activities.map((id) => [id, seasons]));
const everyone = (seasons: readonly ReminderSeason[]) => on(seasons, ...ACTIVITIES.map(({ id }) => id));
/** Ski toute l'année : un ski de novembre tombe dans « été et automne ». */
const snow: Rule = { ...on(ALL, "ski", "alpinisme"), ...on(WINTER_SPRING, "randonnee") };

export const DANGERS = [
  { id: "plaque", name: "Avalanche de plaque", rule: snow },
  { id: "neige-humide", name: "Avalanche de neige humide", rule: snow },
  { id: "corniche", name: "Corniche", rule: snow },
  // La randonnée : selon le glacier croisé, voir `selectDangers`.
  { id: "crevasse", name: "Crevasse", rule: on(ALL, "ski", "alpinisme", "randonnee") },
  { id: "serac", name: "Sérac", rule: on(ALL, "ski", "alpinisme") },
  { id: "glissade", name: "Glissade sur neige dure ou névé", rule: everyone(ALL) },
  { id: "chute-rocher", name: "Chute de hauteur en rocher", rule: on(ALL, "alpinisme", "escalade", "via-ferrata", "randonnee") },
  { id: "pierres", name: "Chute de pierres", rule: { ...on(ALL, "alpinisme", "escalade", "via-ferrata"), ...on(SPRING_AUTUMN, "randonnee", "ski") } },
  { id: "orage", name: "Orage et foudre", rule: everyone(SPRING_AUTUMN) },
  { id: "froid", name: "Froid et hypothermie", rule: everyone(ALL) },
  { id: "brouillard", name: "Brouillard et désorientation", rule: everyone(ALL) },
  { id: "chaleur", name: "Chaleur et déshydratation", rule: everyone(SPRING_AUTUMN) },
  { id: "crue", name: "Crue torrentielle et gué", rule: on(SPRING_AUTUMN, "randonnee", "alpinisme", "via-ferrata", "escalade") },
  { id: "fatigue", name: "Fatigue et horaire dépassé", rule: everyone(ALL) },
] as const satisfies readonly { id: string; name: string; rule: Rule }[];

export type DangerId = (typeof DANGERS)[number]["id"];

export type Selection = {
  activity: ActivityId | "";
  date: string;
  period?: Period | null;
  /** Un code d'orage dans la prévision gardée. */
  storm?: boolean;
  /**
   * La trace face aux contours de glaciers. `false` seulement quand les contours lus couvrent toute la trace ;
   * sinon laisser absent.
   */
  crossesGlacier?: boolean;
};

/** Toutes les saisons touchées, du premier au dernier jour. */
function seasonsOf(date: string, period: Period | null | undefined): readonly ReminderSeason[] | null {
  if (date) {
    const season = seasonOfDate(date);
    return season && [season];
  }
  if (!period) return null;
  const found = new Set<ReminderSeason>();
  const last = period.to.slice(0, 7);
  for (let month = new Date(`${period.from.slice(0, 7)}-01T00:00:00Z`); found.size < ALL.length && month.toISOString().slice(0, 7) <= last; month.setUTCMonth(month.getUTCMonth() + 1)) {
    found.add(seasonOfDate(`${month.toISOString().slice(0, 7)}-01`)!);
  }
  return [...found];
}

export function selectDangers({ activity, date, period, storm, crossesGlacier }: Selection) {
  const seasons = seasonsOf(date, period);
  const activities = activity ? [activity] : ACTIVITIES.map(({ id }) => id);
  const listed = (rule: Rule) => activities.some((id) => rule[id]?.some((season) => !seasons || seasons.includes(season)));
  const shown = DANGERS.filter(({ id, rule }) => {
    if (id === "orage" && storm) return true;
    if (id === "crevasse") {
      if (crossesGlacier) return true;
      if (crossesGlacier === false && activity === "randonnee") return false;
    }
    return listed(rule);
  });
  return { ids: shown.map(({ id }) => id as DangerId), noActivity: !activity, noDate: !seasons };
}
