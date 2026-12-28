/** Fichier d'agenda (RFC 5545) fabriqué sur l'appareil. */
export type AgendaEvent = {
  uid: string;
  title: string;
  /** « AAAA-MM-JJ » du premier jour. */
  day: string;
  days: number;
  /** « HH:MM » ; vide : heure non notée. */
  start: string;
  end?: { day: string; time: string };
  location: string;
  description: string;
  url: string;
  /** Chacun est un événement à part : il a son titre et sonne à son heure. */
  reminders: readonly Reminder[];
};
/** `veille` : la veille du premier jour. `matin` : avant le départ, donc seulement avec une heure de départ. */
export type Reminder = { kind: "veille" | "matin"; time: string; title: string; text: string };

const LINE_BYTES = 75;
const CONTROLS = /[\u0000-\u0008\u000B-\u001F\u007F]/g;
const CLOCK = /^([01]\d|2[0-3]):[0-5]\d$/;

export const isClock = (value: string) => CLOCK.test(value);

/** Une heure avant le départ ; vide sans heure de départ. */
export function morningTime(start: string): string {
  if (!isClock(start)) return "";
  return `${String((Number(start.slice(0, 2)) + 23) % 24).padStart(2, "0")}${start.slice(2)}`;
}

const escapeText = (value: string) =>
  value.replace(/\r\n?/g, "\n").replace(/\t/g, " ").replace(CONTROLS, "").replace(/[\\;,]/g, "\\$&").replace(/\n/g, "\\n");

/** Une suite commence par une espace, qui compte dans ses 75 octets (§ 3.1). */
function fold(line: string): string {
  const encoder = new TextEncoder();
  let out = "";
  let size = 0;
  for (const char of line) {
    const bytes = encoder.encode(char).length;
    if (size + bytes > LINE_BYTES) {
      out += "\r\n ";
      size = 1;
    }
    out += char;
    size += bytes;
  }
  return out;
}

const compact = (value: string) => value.replace(/[-:]/g, "");
const addDays = (day: string, count: number) => new Date(Date.parse(`${day}T00:00:00Z`) + count * 86_400_000).toISOString().slice(0, 10);
/** Heure sans fuseau (§ 3.3.5) : la même à la montre, où que soit l'appareil. */
const floating = (day: string, time: string) => `${compact(day)}T${compact(time)}00`;

/** Sur un jour avec une heure : un rendez-vous. Sinon, des journées entières, la fin exclue. */
function whenLines({ day, days, start, end }: AgendaEvent): string[] {
  if (days > 1 || !start) return [`DTSTART;VALUE=DATE:${compact(day)}`, `DTEND;VALUE=DATE:${compact(addDays(day, days))}`];
  const from = floating(day, start);
  const to = end && isClock(end.time) ? floating(end.day, end.time) : "";
  return [`DTSTART:${from}`, ...(to > from ? [`DTEND:${to}`] : [])];
}

function eventLines({ uid, title, description, url }: Pick<AgendaEvent, "uid" | "title" | "description" | "url">, now: Date, when: string[], rest: string[]): string[] {
  return [
    "BEGIN:VEVENT",
    `UID:${escapeText(uid)}`,
    `DTSTAMP:${compact(now.toISOString().slice(0, 19))}Z`,
    ...when,
    `SUMMARY:${escapeText(title)}`,
    `DESCRIPTION:${escapeText(description)}`,
    // Une adresse n'est pas du texte : pas d'échappement, mais aucun caractère de contrôle.
    ...(url ? [`URL:${url.replace(/[\u0000-\u001F\u007F]/g, "")}`] : []),
    ...rest,
    "END:VEVENT",
  ];
}

/** Une heure du matin qui suit le départ est celle du soir d'avant : départ à 0 h 30, rappel à 23 h 30. */
const reminderDay = (kind: Reminder["kind"], day: string, time: string, start: string) => (kind === "matin" && time < start ? day : addDays(day, -1));

/** `vide` : pas d'heure lisible. `passe` : le moment est derrière, à l'heure de l'appareil. */
export function reminderProblem(kind: Reminder["kind"], day: string, time: string, start: string, now: Date): "vide" | "passe" | null {
  if (!isClock(time)) return "vide";
  return new Date(`${reminderDay(kind, day, time, start)}T${time}:00`) <= now ? "passe" : null;
}

function reminderLines(event: AgendaEvent, now: Date, { kind, time, title, text }: Reminder): string[] {
  const { day, start, url } = event;
  if (!isClock(time) || (kind === "matin" && !isClock(start))) return [];
  const at = floating(reminderDay(kind, day, time, start), time);
  const description = [text, url].filter(Boolean).join("\n");
  const alarm = ["BEGIN:VALARM", "ACTION:DISPLAY", `DESCRIPTION:${escapeText(title)}`, "TRIGGER:PT0S", "END:VALARM"];
  return eventLines({ uid: `${event.uid}-${kind}`, title, description, url }, now, [`DTSTART:${at}`], alarm);
}

export function buildIcs(event: AgendaEvent, now: Date): string {
  return [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//AlpiSafe//Sortie//FR",
    ...eventLines(event, now, whenLines(event), event.location ? [`LOCATION:${escapeText(event.location)}`] : []),
    ...event.reminders.flatMap((reminder) => reminderLines(event, now, reminder)),
    "END:VCALENDAR",
  ].map(fold).join("\r\n") + "\r\n";
}
