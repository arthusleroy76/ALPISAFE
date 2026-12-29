/** Le compte rendu d'une sortie faite : types, lecture défensive et fusion. Tout est facultatif et saisi par la personne. */
import { CHECKPOINT_NAME_MAX } from "./checkpoints";

export const REPORT_TEXT_MAX = 1000;
const TIMES_MAX = 40;
export const DECIDED = ["comme-prevu", "adapte", "demi-tour"] as const;
export const REPORT_TEXTS = ["snow", "terrain", "weather", "incident", "remember"] as const;

/** `nextDay` : la personne dit que cette heure est celle du lendemain de son départ. `name` : le point de passage. */
export type ReportTime = { clock: string; nextDay?: boolean; name?: string };
/** `times` : « haut », « retour », ou l'endroit d'une trace (`decisionId`). */
export type Report = {
  start?: string;
  times?: Record<string, ReportTime>;
  decided?: (typeof DECIDED)[number];
} & Partial<Record<(typeof REPORT_TEXTS)[number], string>>;

const CLOCK = /^([01]\d|2[0-3]):[0-5]\d$/;
const node = (value: unknown) => (value && typeof value === "object" && !Array.isArray(value) ? (value as Record<string, unknown>) : {});
const isClock = (value: unknown): value is string => typeof value === "string" && CLOCK.test(value);

function readTimes(value: unknown): Record<string, ReportTime> {
  return Object.fromEntries(Object.entries(node(value)).slice(0, TIMES_MAX).flatMap(([key, item]) => {
    const { clock, nextDay, name } = node(item);
    if (!isClock(clock)) return [];
    const time: ReportTime = { clock, ...(nextDay === true && { nextDay }), ...(typeof name === "string" && { name: name.slice(0, CHECKPOINT_NAME_MAX) }) };
    return [[key.slice(0, 40), time]];
  }));
}

/** `undefined` quand rien de lisible n'est noté : une sortie sans compte rendu n'en gagne pas un vide. */
export function readReport(value: unknown): Report | undefined {
  const data = node(value);
  const times = readTimes(data.times);
  const decided = DECIDED.find((choice) => choice === data.decided);
  const report: Report = {
    ...(isClock(data.start) && { start: data.start }),
    ...(Object.keys(times).length > 0 && { times }),
    ...(decided && { decided }),
    ...Object.fromEntries(REPORT_TEXTS.flatMap((key) => {
      const text = data[key];
      return typeof text === "string" && text.trim() ? [[key, text.slice(0, REPORT_TEXT_MAX)]] : [];
    })),
  };
  return Object.keys(report).length ? report : undefined;
}
