/**
 * Le programme d'une sortie tel qu'il voyage dans le fragment du lien. Tout ce qui revient d'un lien est lu avec
 * défiance. Conception : docs/superpowers/specs/2026-12-26-programme-a-partager-design.md.
 */
import { isDay, type Booking, type Period, type PrepPlace } from "@/features/preparation-sorties/logique/parcours/prep";
import { AREA_MAX, describeDate, parseDays, PARTICIPANT_NAME_MAX, PARTICIPANTS_MAX } from "@/features/preparation-sorties/logique/sortie/details";
import { CHECKPOINT_NAME_MAX } from "@/features/preparation-sorties/logique/sortie/checkpoints";
import { ITEM_MAX, ITEMS_MAX } from "@/features/preparation-sorties/logique/sortie/checklist";
import { TITLE_MAX, type SavedOuting } from "@/features/preparation-sorties/logique/sortie/saved";
import { readStatus, type OutingStatus } from "@/features/preparation-sorties/logique/sortie/status";
import { fr } from "@/shared/i18n/fr";
import { organisationTexts } from "@/shared/i18n/fr-organisation";
import { frProgramme as t } from "@/shared/i18n/fr-programme";
import { historyUrlOf, isRouteSource, LICENCE_URLS, pageUrlOf, routeIdOf } from "@/shared/validation/links";
import { setOf } from "@/features/itineraires/logique/official-sets";
import { trackOrderNotice } from "@/features/itineraires/logique/warning";
import { NUMBERS_READ_ON, RESCUE } from "./secours";

const VERSION = 1;
export const CONTACT_NAME_MAX = 60;
export const PHONE_MAX = 30;
/** Au-delà, certaines messageries coupent le lien. Seuil de prudence, sans source. */
export const LONG_LINK = 2000;
/** Bien au-dessus du plus gros programme que les longueurs maximales permettent d'écrire. */
const CODE_MAX = 100_000;
const PLACE_MAX = 120;
const HUT_NAME_MAX = 120;
const NOTE_MAX = 600;

const SOURCES: readonly PrepPlace["source"][] = ["alpisafe", "ign", "osm", "c2c", "gpx", "carte", "osm-way", "ch", "off"];
const BOOKINGS: readonly Booking[] = ["a-faire", "demandee", "confirmee", "complet"];

export type Programme = {
  madeAt: number;
  title: string;
  status: OutingStatus;
  /** `dated` : date de la source d’un sentier public ; absente des anciens liens. */
  place: { name: string; where: string; lat: number; lng: number; source: PrepPlace["source"]; id: number | null; dated?: string; unordered?: boolean } | null;
  date: string;
  period: Period | null;
  days: number;
  start: string;
  back: { day: string; time: string };
  contact: { name: string; phone: string };
  access: string;
  night: { hut: string; booking: Booking; day: string } | null;
  triggers: string;
  fallback: string;
  limit: string;
  /** Le point de passage auquel l'heure limite se rapporte ; vide s'il n'est pas choisi ou n'existe plus. */
  limitAt: string;
  people: string[];
  kit: string[];
};

export type ShareChoices = { madeAt: number; back: Programme["back"]; contact: Programme["contact"]; withPeople: boolean; withKit: boolean };

/* Contrôles et sens d'écriture : un texte reçu ne doit pas pouvoir se faire passer pour un autre. */
const HIDDEN = /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F-\u009F\u00AD\u061C\u115F\u1160\u180E\u200B\u200E\u200F\u2028\u2029\u202A-\u202E\u2060-\u2064\u2066-\u2069\u3164\uFEFF\uFFA0]/g;
const block = (value: unknown, max: number) => {
  if (typeof value !== "string") return "";
  const clean = value.replace(/\r\n?/g, "\n").replace(HIDDEN, "").replace(/\n(?:[^\S\n]*\n){2,}/g, "\n\n");
  // Par point de code : une coupe ne laisse jamais la moitié d'un émoji.
  return Array.from(clean).slice(0, max).join("").trim();
};
const line = (value: unknown, max: number) => block(typeof value === "string" ? value.replace(/[\t\r\n]+/g, " ") : value, max);
const day = (value: unknown) => (isDay(value) ? value : "");
const time = (value: unknown) => (typeof value === "string" && /^([01]\d|2[0-3]):[0-5]\d$/.test(value) ? value : "");
const list = (value: unknown, count: number, max: number) => (Array.isArray(value) ? value.slice(0, count).map((item) => line(item, max)).filter(Boolean) : []);
type Node = Record<string, unknown>;
const node = (value: unknown): Node => (value && typeof value === "object" && !Array.isArray(value) ? (value as Node) : {});
const within = (value: unknown, limit: number) => (typeof value === "number" && Math.abs(value) <= limit ? Math.round(value * 1e5) / 1e5 : null);

function readPlace(value: unknown): Programme["place"] {
  const data = node(value);
  const name = line(data.n, PLACE_MAX);
  const source = SOURCES.find((item) => item === data.s);
  const lat = within(data.la, 90);
  const lng = within(data.lo, 180);
  if (!name || !source || lat === null || lng === null) return null;
  const id = isRouteSource(source) && Number.isInteger(data.i) && (data.i as number) > 0 ? (data.i as number) : null;
  const dated = source === "off" ? day(data.md) : "";
  return { name, where: line(data.w, AREA_MAX), lat, lng, source, id, ...(dated && { dated }), ...(source === "off" && data.mo === 1 && { unordered: true }) };
}

function read(data: Node): Programme {
  const [from, to] = Array.isArray(data.r) ? [day(data.r[0]), day(data.r[1])] : ["", ""];
  const night = data.n ? node(data.n) : null;
  const date = day(data.d);
  return {
    madeAt: data.at as number,
    title: line(data.t, TITLE_MAX) || t.untitled,
    status: readStatus(data.s),
    place: readPlace(data.p),
    date,
    period: !date && from && to && from <= to ? { from, to } : null,
    days: parseDays(typeof data.j === "number" ? String(data.j) : "") ?? 1,
    start: time(data.h),
    back: { day: day(data.rj), time: time(data.rh) },
    contact: { name: line(node(data.c).n, CONTACT_NAME_MAX), phone: line(node(data.c).t, PHONE_MAX) },
    access: block(data.a, NOTE_MAX),
    night: night && { hut: line(night.h, HUT_NAME_MAX), booking: BOOKINGS.find((item) => item === night.b) ?? "a-faire", day: day(night.d) },
    triggers: block(data.tr, NOTE_MAX),
    fallback: block(data.rp, NOTE_MAX),
    limit: time(data.lim),
    limitAt: line(data.lp, CHECKPOINT_NAME_MAX),
    people: list(data.g, PARTICIPANTS_MAX, PARTICIPANT_NAME_MAX),
    kit: list(data.m, ITEMS_MAX, ITEM_MAX),
  };
}

/** Les clés courtes du lien. Un champ vide n'est pas écrit. */
function pack(programme: Programme): Node {
  const { madeAt, title, status, place, date, period, days, start, back, contact, access, night, triggers, fallback, limit, limitAt, people, kit } = programme;
  const data: Node = {
    v: VERSION, at: madeAt, t: title, s: status === "preparation" ? "" : status,
    p: place && { n: place.name, w: place.where, la: place.lat, lo: place.lng, s: place.source, ...(place.id !== null && { i: place.id }), ...(place.dated && { md: place.dated }), ...(place.unordered && { mo: 1 }) },
    d: date, r: period && [period.from, period.to], j: days > 1 ? days : "", h: start, rj: back.day, rh: back.time,
    c: (contact.name || contact.phone) && { n: contact.name, t: contact.phone },
    a: access, n: night && { h: night.hut, b: night.booking, ...(night.day && { d: night.day }) }, tr: triggers, rp: fallback, lim: limit, lp: limit && limitAt,
    g: people.length && people, m: kit.length && kit,
  };
  return Object.fromEntries(Object.entries(data).filter(([, value]) => value));
}

/** La date de la source et l'ordre inconnu, lus dans la trace jointe : seulement si c'est bien celle de ce sentier. */
function trackFacts(gpx: string, id: number | null): { dated?: string; unordered?: boolean } {
  const [, attributes = ""] = /<alpisafe:origin ([^>]*)>/.exec(gpx) ?? [];
  if (!attributes.includes(` id="${id}"`)) return {};
  return { dated: /\bmodified="(\d{4}-\d{2}-\d{2})"/.exec(attributes)?.[1], unordered: attributes.includes(' unordered="true"') };
}

export function buildProgramme(outing: SavedOuting, { madeAt, back, contact, withPeople, withKit }: ShareChoices): Programme {
  const { prep, details, planB } = outing;
  const place = prep?.place ?? null;
  const source = place?.source;
  const days = parseDays(details.days);
  const limitAt = planB.checkpoint === "arrivee" ? t.arrival : outing.checkpoints.find((point) => point.id === planB.checkpoint)?.name ?? "";
  // Passe par la même lecture que le lien : l'aperçu et le destinataire voient la même chose.
  return read(pack({
    madeAt, title: outing.title, status: outing.status,
    place: place && { name: place.name, where: place.where, lat: place.lat, lng: place.lng, source: place.source, id: isRouteSource(source) ? routeIdOf(source, place.url) : null, ...(source === "off" && trackFacts(outing.main?.text ?? "", routeIdOf(source, place.url))) },
    date: details.date, period: prep?.period ?? null, days: days ?? 1,
    // Sur plusieurs jours, le départ noté pour le premier passe avant celui du parcours guidé.
    start: (days !== 1 && outing.dayStarts[0]) || outing.timing.start, back, contact,
    access: prep?.access ?? "",
    night: prep?.night.planned ? { hut: prep.night.hut, booking: prep.night.booking, day: prep.night.bookedFor } : null,
    triggers: prep?.triggers ?? "", fallback: planB.note, limit: planB.limit, limitAt,
    people: withPeople ? details.participants : [],
    kit: withKit ? outing.checklist.map((item) => item.label) : [],
  }));
}

export function encodeProgramme(programme: Programme): string {
  const bytes = new TextEncoder().encode(JSON.stringify(pack(programme)));
  return btoa(Array.from(bytes, (byte) => String.fromCharCode(byte)).join("")).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

export type ProgrammeRead = { state: "vide" } | { state: "abime" } | { state: "recent" } | { state: "lu"; programme: Programme };

export function readProgramme(hash: string): ProgrammeRead {
  const code = hash.replace(/^#/, "");
  if (!code) return { state: "vide" };
  if (code.length > CODE_MAX || !/^[A-Za-z0-9_-]+$/.test(code)) return { state: "abime" };
  let data: Node;
  try {
    const bytes = Uint8Array.from(atob(code.replace(/-/g, "+").replace(/_/g, "/")), (char) => char.charCodeAt(0));
    data = node(JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(bytes)));
  } catch {
    return { state: "abime" };
  }
  if (!Number.isInteger(data.v) || (data.v as number) < VERSION) return { state: "abime" };
  if ((data.v as number) > VERSION) return { state: "recent" };
  if (typeof data.at !== "number" || Number.isNaN(new Date(data.at).getTime())) return { state: "abime" };
  return { state: "lu", programme: read(data) };
}

/** Le dernier jour d'une sortie datée ; vide sans date. */
export function lastDay(date: string, days: number): string {
  return isDay(date) ? new Date(Date.parse(`${date}T00:00:00Z`) + (days - 1) * 86_400_000).toISOString().slice(0, 10) : "";
}

/** Passée quand le dernier jour annoncé, retour prévu compris, est avant aujourd'hui. */
export function isPastProgramme({ date, days, period, back }: Programme, today: string): boolean {
  const last = [lastDay(date, days), period?.to ?? "", back.day].sort().at(-1)!;
  return !!last && last < today;
}

/** Un retour noté avant le départ, ou avant le début de la période, est presque toujours une faute de saisie. */
export function backBeforeStart({ date, period, start, back }: Programme): "depart" | "periode" | null {
  const first = date || period?.from;
  if (!first || !back.day) return null;
  const early = back.day < first || (back.day === date && !!start && !!back.time && back.time < start);
  return early ? (date ? "depart" : "periode") : null;
}

/** `null` : ce qui est écrit n'a pas la forme d'un numéro, il reste du texte. */
export function telHref(phone: string): string | null {
  const plus = phone.startsWith("+");
  // « +33 (0)6… » : le zéro entre parenthèses ne se compose pas après un indicatif.
  const digits = (plus ? phone.replace("(0)", "") : phone).replace(/\D/g, "");
  return /^\+?[\d .()-]+$/.test(phone) && digits.length >= 3 && digits.length <= 15 ? `tel:${plus ? "+" : ""}${digits}` : null;
}

export const dayText = (value: string) => describeDate(value, "")!.label.replace(/ 1 (?=\D)/, " 1er ");
export const timeText = (value: string) => value.replace(":", " h ");

export function whenOf({ date, period, days }: Programme): string {
  if (period) return (days > 1 ? t.within(days, dayText(period.from), dayText(period.to)) : t.period(dayText(period.from), dayText(period.to)));
  if (!date) return t.noDate;
  const written = dayText(date).replace(/^./, (first) => first.toLocaleUpperCase("fr-FR"));
  return days > 1 ? `${written} · ${t.days(days)}` : written;
}

export function backOf({ back }: Programme): string {
  const when = back.day ? dayText(back.day) : "";
  const hour = back.time ? timeText(back.time) : "";
  if (when && hour) return t.at(when, hour);
  return when || hour || t.notNoted;
}

const longDay = new Intl.DateTimeFormat("fr-FR", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
/** « 14 février 2027 », sans le jour de la semaine. */
const plainDay = (value: string) => longDay.format(new Date(`${value}T00:00:00Z`)).replace(/^1 /, "1er ");
export const numbersReadOn = plainDay(NUMBERS_READ_ON);

export function bookingText({ booking, day: booked }: NonNullable<Programme["night"]>): string {
  const state = organisationTexts.bookings[booking];
  return `${t.booking} : ${booked ? t.bookedFor(state, plainDay(booked)) : state}`;
}

export const limitText = ({ limit, limitAt }: Programme) => [timeText(limit), limitAt].filter(Boolean).join(", ");

const moment = new Intl.DateTimeFormat("fr-FR", { day: "numeric", month: "long", year: "numeric" });
export function madeText(madeAt: number): string {
  const at = new Date(madeAt);
  return `${moment.format(at).replace(/^1 /, "1er ")} à ${at.getHours()} h ${String(at.getMinutes()).padStart(2, "0")}`;
}

export function placeCoordinates({ lat, lng, source }: NonNullable<Programme["place"]>): string {
  return source === "alpisafe" ? t.massifCoordinates(lat, lng) : t.coordinates(lat, lng);
}

/** La source du lieu ; pour un itinéraire en ligne, son crédit et les adresses reconstruites depuis le numéro. */
export function creditOf({ source, id, dated, unordered }: NonNullable<Programme["place"]>): { text: string; links: { label: string; href: string }[] } {
  if (!isRouteSource(source)) return { text: t.sources[source], links: [] };
  // Sentiers publics : éditeur, licence et sens de la date se lisent dans le numéro.
  const set = source === "off" && id !== null ? setOf(id) : undefined;
  const licenceUrl = set ? set.licence.url : LICENCE_URLS[source];
  const licences = licenceUrl ? [{ label: t.licences[source], href: licenceUrl }] : [];
  const notice = trackOrderNotice(source, unordered);
  const text = [
    set ? [`${set.attribution(id!)} (${set.licence.name})`, ...(dated ? [set.dated(plainDay(dated))] : [])].join(". ") + "." : fr.routes.attribution[source],
    ...(notice ? [notice] : []),
  ].join(" ");
  if (id === null) return { text, links: licences };
  const authors = source === "c2c" ? [{ label: t.authors, href: historyUrlOf(source, id) }] : [];
  return { text, links: [...authors, { label: t.pages[source], href: pageUrlOf(source, id) }, ...licences] };
}

export function programmeText(programme: Programme): string {
  const { madeAt, title, status, place, start, contact, access, night, triggers, fallback, limit, people, kit } = programme;
  const credit = place && creditOf(place);
  const part = (label: string, value: string) => (value ? `${label} : ${value}` : "");
  const sections = [
    [status === "preparation" ? "" : t.status[status], title, whenOf(programme), t.writtenText(madeText(madeAt))],
    place ? [part(t.place, [place.name, place.where].filter(Boolean).join(", ")), placeCoordinates(place), credit!.text, ...credit!.links.map((link) => `${link.label} : ${link.href}`)] : [],
    [
      `${t.departure} : ${start ? timeText(start) : t.notNoted}`,
      `${t.back} : ${backOf(programme)}`,
      `${t.contact} : ${[contact.name, contact.phone].filter(Boolean).join(", ") || t.notNotedContact}`,
    ],
    [
      part(t.access, access),
      night ? `${t.night} : ${night.hut || t.hut}. ${bookingText(night)}` : "",
      part(t.group, people.join(", ")),
      part(t.kit, kit.join(", ")),
    ],
    [part(t.triggers, triggers), part(t.fallback, fallback), part(t.limit, limit && limitText(programme))],
    [t.noForecast],
    [
      t.lateTitle,
      t.late.text,
      ...RESCUE.filter((rescue) => rescue.number !== "112" || rescue.exception).map(({ country, number, exception }) => `${country} : ${number}${exception ? ` (${exception.place} : ${exception.number})` : ""}`),
      t.late.elsewhere,
      t.late.textNote(numbersReadOn),
    ],
  ];
  return sections.map((lines) => lines.filter(Boolean).join("\n")).filter(Boolean).join("\n\n");
}
