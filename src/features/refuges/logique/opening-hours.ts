/**
 * Lecture d'`opening_hours`, sans langue. Une valeur est lue en entier ou pas du tout : une lecture partielle
 * cacherait ce qui n'a pas été compris. https://wiki.openstreetmap.org/wiki/Key:opening_hours/specification
 */

/** Mois comptés de 0 à 11. Jour `null` : le mois entier. */
export type Moment = { month: number; day: number | null };
/** `to` à `null` : un mois ou une date seuls. */
export type Dates = { from: Moment; to: Moment | null; sameMonth: boolean };
/** Jours comptés de 0 (lundi) à 6. */
export type Day = number | { from: number; to: number } | "PH" | "SH" | "PH-1";
/** `to` à `null` : heure de fin non précisée. */
export type Time = { from: string; to: string | null } | "daylight" | "anytime";
/** `open` : le mot est écrit dans la source. */
export type Rule = { dates: Dates[]; days: Day[]; times: Time[]; open: boolean; closed: boolean; comment: string | null };

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const LAST_DAYS = [31, 29, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
const WEEK = ["Mo", "Tu", "We", "Th", "Fr", "Sa", "Su"];

const listOf = (item: string) => `${item}(?:,${item})*`;
const MONTH = `(?:${MONTHS.join("|")})`;
const DATES = `${MONTH}(?: \\d{1,2})?(?:-(?:${MONTH}(?: \\d{1,2})?|\\d{1,2}))?`;
const DAY = `(?:PH-1 day|PH|SH|(?:${WEEK.join("|")})(?:-(?:${WEEK.join("|")}))?)`;
const TIME = `(?:\\d{1,2}:\\d{2}-\\d{1,2}:\\d{2}|\\d{1,2}:\\d{2}\\+|sunrise-sunset|24/7)`;
/** Mois et dates, jours, heures, mot, commentaire (remplacé par son numéro) : chacun facultatif, dans cet ordre. */
const RULE = new RegExp(
  `^(?:(${listOf(DATES)})(?=[: ]|$):? ?)?(?:(${listOf(DAY)})(?: |$))?(?:(${listOf(TIME)})(?: |$))?(?:([Oo]pen|[Oo]ff|[Cc]losed)(?: |$))?(?:"(\\d+)")?$`,
);
const HAS_TIME_OR_WORD = /\d:\d{2}|sunrise|24\/7|\b(?:open|off|closed)\b/i;
const STARTS_WITH_TIME = /^(?:\d{1,2}:\d{2}|sunrise|24\/7)/;

function parseDates(text: string): Dates | null {
  const [start, end] = text.split("-");
  const [fromName, fromDay] = start.split(" ");
  const from = { month: MONTHS.indexOf(fromName), day: fromDay === undefined ? null : Number(fromDay) };
  const sameMonth = end !== undefined && /^\d/.test(end);
  let to: Moment | null = null;
  if (end !== undefined) {
    const [toName, toDay] = sameMonth ? [fromName, end] : end.split(" ");
    to = { month: MONTHS.indexOf(toName), day: toDay === undefined ? null : Number(toDay) };
  }
  const exists = ({ month, day }: Moment) => day === null || (day >= 1 && day <= LAST_DAYS[month]);
  if (!exists(from) || (to && !exists(to))) return null;
  if (to) {
    if ((from.day === null) !== (to.day === null)) return null;
    // « Jan-Jan », « Jun 30-15 » : on ne devine pas ce que la personne a voulu écrire.
    if (from.day === null && from.month === to.month) return null;
    if (sameMonth && to.day! < from.day!) return null;
  }
  return { from, to, sameMonth };
}

function parseDay(text: string): Day[] | null {
  if (text === "PH" || text === "SH") return [text];
  if (text === "PH-1 day") return ["PH-1"];
  const [from, to] = text.split("-").map((name) => WEEK.indexOf(name));
  if (to === undefined) return [from];
  if (from === to) return null;
  // « Sa-Su » : deux jours qui se suivent se disent comme « Sa,Su ».
  return to === (from + 1) % 7 ? [from, to] : [{ from, to }];
}

/** « 9:00 » donne « 09:00 » ; `null` pour une heure qui n'existe pas. */
function clock(text: string, last: number): string | null {
  const [hours, minutes] = text.split(":").map(Number);
  return minutes < 60 && hours * 60 + minutes <= last ? text.padStart(5, "0") : null;
}

function parseTime(text: string): Time | null {
  if (text === "24/7") return "anytime";
  if (text === "sunrise-sunset") return "daylight";
  const [start, end] = text.replace("+", "").split("-");
  const from = clock(start, 23 * 60 + 59);
  const to = end === undefined ? null : clock(end, 24 * 60);
  return from && (end === undefined || to) ? { from, to } : null;
}

export const isEveryDay = (day: Day) => typeof day === "object" && day.from === 0 && day.to === 6;

const allRead = <T>(items: (T | null)[]) => (items.every((item) => item !== null) ? (items as T[]) : null);
const split = (list: string | undefined) => list?.split(",") ?? [];

function parseRule(text: string, comments: string[]): Rule | null {
  const match = RULE.exec(text);
  if (!text || !match) return null;
  const [, dateList, dayList, timeList, word, commentAt] = match;
  const dates = allRead(split(dateList).map(parseDates));
  const days = allRead(split(dayList).map(parseDay))?.flat();
  let times = allRead(split(timeList).map(parseTime));
  if (!dates || !days || !times) return null;
  if (times.includes("anytime") && times.length > 1) return null;
  const [first] = times;
  // Un mois sans heure est déjà un jour entier. Après des jours, la journée entière se dit : sans elle, la phrase reste en suspens.
  if (times.length === 1 && typeof first === "object" && first.from === "00:00" && first.to === "24:00") {
    times = dates.length && !days.length ? [] : ["anytime"];
  }
  const open = word?.toLowerCase() === "open";
  const closed = word !== undefined && !open;
  const comment = (commentAt !== undefined && comments[Number(commentAt)]) || null;
  return dates.length || days.length || times.length || closed || comment ? { dates, days, times, open, closed, comment } : null;
}

/** Une virgule commence une règle quand la précédente a déjà des heures ou un mot, et que la suite n'est pas une heure. */
function rulesOf(segment: string): string[] {
  const rules: string[] = [];
  for (const piece of segment.split(",").map((part) => part.trim())) {
    const previous = rules.at(-1);
    if (previous === undefined || (HAS_TIME_OR_WORD.test(previous) && !STARTS_WITH_TIME.test(piece))) rules.push(piece);
    else rules[rules.length - 1] = `${previous},${piece}`;
  }
  return rules;
}

/** `null` : le texte d'origine est à montrer tel quel. */
export function parseOpeningHours(raw: string): "always" | Rule[] | null {
  if (raw.split('"').length % 2 === 0) return null;
  const comments: string[] = [];
  const bare = raw
    .replace(/"([^"]*)"/g, (_, comment: string) => ` "${comments.push(comment.trim()) - 1}" `)
    .replace(/\s+/g, " ")
    .replace(/ ?([-,]) ?/g, "$1");
  const rules = allRead(bare.split(";").flatMap(rulesOf).map((text) => parseRule(text.trim(), comments)));
  if (!rules) return null;
  if (rules.every((rule) => !rule.dates.length && !rule.days.length && !rule.times.length && !rule.closed)) return null;
  // Après une autre règle, un « fermé » sans date ni jour ferme tout : sans doute pas ce que la personne voulait dire.
  if (rules.some((rule, index) => index > 0 && rule.closed && !rule.dates.length && !rule.days.length)) return null;
  const [only] = rules;
  const always = rules.length === 1 && only.times[0] === "anytime" && !only.dates.length && !only.days.length && !only.closed && !only.comment;
  return always ? "always" : rules;
}
