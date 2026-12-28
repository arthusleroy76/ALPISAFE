/** Les horaires en phrases : une seule écriture pour les cinq langues, avec les mots de chacune. */
import { isEveryDay, parseOpeningHours, type Dates, type Day, type Moment, type Rule, type Time } from "@/features/refuges/logique/opening-hours";
import type { frHours } from "./fr-hours";
import { LOCALE_TAGS, type RefugeLocale } from "./locales";

export type OpeningWords = typeof frHours;

export const fill = (template: string, values: Record<string, string | number>) =>
  template.replace(/\{(\w+)\}/g, (slot, name: string) => String(values[name] ?? slot));

/** Une phrase par règle ; `null` : le texte d'origine est à montrer tel quel. */
export function openingLines(raw: string, { always, separator, hours: words }: OpeningWords, locale: RefugeLocale): string[] | null {
  const read = parseOpeningHours(raw);
  if (read === null) return null;
  if (read === "always") return [always];
  const tag = LOCALE_TAGS[locale];
  const french = locale === "fr";
  const list = (items: string[]) => new Intl.ListFormat(tag).format(items);
  const inUtc = (options: Intl.DateTimeFormatOptions, date: number) => new Intl.DateTimeFormat(tag, { ...options, timeZone: "UTC" }).format(date);

  /** Un jour du mois, ou le mois seul. 2024 : le 29 février s'écrit. */
  const date = ({ month, day }: Moment) => {
    const written = inUtc({ month: "long", day: day === null ? undefined : "numeric" }, Date.UTC(2024, month, day ?? 1));
    return french ? written.replace(/^1 /, "1er ") : written;
  };
  const dates = ({ from, to, sameMonth }: Dates) => {
    if (!to) return date(from);
    // « du 15 au 30 juin » : en français le mois ne se dit qu'une fois.
    const start = french && sameMonth ? (from.day === 1 ? "1er" : String(from.day)) : date(from);
    const written = fill(from.day === null ? words.monthRange : words.dateRange, { from: start, to: date(to) });
    return french ? written.replace(/^de (?=[ao])/, "d’") : written;
  };

  // Le 1er janvier 2024 était un lundi.
  const weekday = (index: number) => inUtc({ weekday: "long" }, Date.UTC(2024, 0, 1 + index));
  const day = (value: Day) => {
    if (typeof value === "number") return weekday(value);
    if (value === "PH") return words.publicHolidays;
    if (value === "SH") return words.schoolHolidays;
    if (value === "PH-1") return words.holidayEves;
    if (isEveryDay(value)) return words.everyDay;
    return fill(words.dayRange, { from: weekday(value.from), to: weekday(value.to) });
  };

  /** « Tous les jours » et « jours fériés » dans la même liste se disent d'un seul tenant. */
  const days = (values: Day[]) => {
    if (!values.some(isEveryDay) || !values.includes("PH")) return values.map(day);
    return values.filter((value) => value !== "PH").map((value) => (isEveryDay(value) ? words.everyDayAndHolidays : day(value)));
  };

  const clock = (value: string) => {
    if (!french) return value;
    const [hours, minutes] = value.split(":");
    return `${Number(hours)}\u00a0h${minutes === "00" ? "" : `\u00a0${minutes}`}`;
  };
  const time = (value: Time) => {
    if (value === "daylight") return words.daylight;
    if (value === "anytime") return words.anyTime;
    if (value.to === null) return fill(words.openEnd, { time: clock(value.from) });
    // Une fin qui n'est pas après le début passe minuit.
    return fill(value.to <= value.from ? words.overnight : words.hourRange, { from: clock(value.from), to: clock(value.to) });
  };

  /** À côté d'autres mois, « de janvier à février et avril » se lit mal : deux mois qui se suivent se disent l'un puis l'autre. */
  const apart = (values: Dates[]) =>
    values.length < 2 ? values : values.flatMap((value) => {
      const { from, to } = value;
      if (from.day !== null || to === null || to.month !== (from.month + 1) % 12) return [value];
      return [from, to].map((month) => ({ from: month, to: null, sameMonth: false }));
    });

  // Le mot « open » ne s'écrit que face à un « fermé » : seul, le titre du bloc le dit déjà.
  const shut = read.some((value) => value.closed);
  const rule = (value: Rule) => {
    // De simples périodes gardent leur écriture : l'une après l'autre, sans « et ».
    if (!value.days.length && !value.times.length && !value.open && !value.closed && value.comment === null) return value.dates.map(dates).join(separator);
    const parts = [
      list(apart(value.dates).map(dates)),
      list(days(value.days)),
      list(value.times.map(time)),
      value.closed ? words.closed : "",
      value.open && !value.times.length && shut ? words.open : "",
      value.comment === null ? "" : fill(words.quoted, { comment: value.comment }),
    ];
    return parts.filter(Boolean).join(", ");
  };
  return read.map(rule);
}

export const writeOpeningHours = (raw: string, words: OpeningWords, locale: RefugeLocale) =>
  openingLines(raw, words, locale)?.join(words.separator) ?? null;
