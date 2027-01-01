/** Ce que la sortie garde déjà, face à un danger. Rien n'est demandé à un service, rien n'est conclu. */
import { departure } from "@/features/preparation-sorties/logique/sortie/departs";
import { ASPECT_WORDS } from "@/features/carte/relief/aspect";
import { keptZones, zoneProblems, zoneSentence } from "@/features/preparation-sorties/logique/parcours/zones";
import { BULLETIN_SERVICES, BULLETIN_ZONES, bulletinStanding, type BulletinExtract } from "@/features/preparation-sorties/logique/parcours/bulletin";
import { EMPTY_PREP, placeKey, type PrepStepId, type WeatherCopy } from "@/features/preparation-sorties/logique/parcours/prep";
import { momentText } from "@/features/preparation-sorties/logique/parcours/states";
import { STEEP_SLOPE, type TrackTerrain } from "@/features/preparation-sorties/logique/parcours/terrain";
import { localDay } from "@/features/preparation-sorties/logique/parcours/weather-slots";
import { duringText } from "@/features/preparation-sorties/logique/parcours/weather-top-values";
import { dayParts, STORM_CODES, type DayPart, type TopRead } from "@/features/preparation-sorties/logique/parcours/weather-top";
import type { SavedOuting } from "@/features/preparation-sorties/logique/sortie/saved";
import { formatHour, formatWhole } from "@/features/meteo-avalanches/meteo/logique/forecast";
import { longDate, rangeText } from "@/features/meteo-avalanches/meteo/logique/briefing";
import type { ParsedGpx } from "@/shared/gpx/types";
import { frDangers } from "@/shared/i18n/fr-dangers";
import { frTerrain } from "@/shared/i18n/fr-terrain";
import { topTexts } from "@/shared/i18n/fr-point-haut";
import { formatDistance, formatElevation } from "@/shared/trace/format";
import { hasStorm, keptForecast, phenomenaOf } from "./forecast";
import type { DangerId } from "./table";

export type Fact = { text: string; go?: { step: PrepStepId | "carte" | "terrain"; label: string } };
/** `track` à `null` : aucune trace, pas encore lue, ou illisible (`trackFailed`). */
export type Known = {
  track: ParsedGpx | null;
  trackFailed?: boolean;
  now: number;
  /** Le terrain lu, seulement quand il vaut encore pour la trace actuelle. */
  relief?: TrackTerrain;
  /** Les valeurs au point haut, seulement quand elles ne sont pas périmées (`topStale`). */
  top?: TopRead;
};

const t = frDangers.fact;
const FOG_CODES = [45, 48];

const lack = (text: string, step: keyof typeof frDangers.go): Fact => ({ text, go: { step, label: frDangers.go[step] } });
const number = (value: number) => value.toLocaleString("fr-FR", { maximumFractionDigits: 1 });
const hour = (time: string) => time.replace(/^0/, "").replace(":", " h ");

/** La validité face au jour de la sortie, ou aux deux bouts de sa période. */
function coverage(outing: SavedOuting, bulletin: BulletinExtract, now: number): string {
  const { date } = outing.details;
  const period = outing.prep?.period;
  const covers = (day: string) => bulletinStanding(bulletin, day, now).covers;
  if (date) return covers(date) ? "" : t.notCovered;
  if (!period) return t.unknownDay;
  return covers(period.from) && covers(period.to) ? "" : t.periodNotCovered;
}

function bulletinFacts(outing: SavedOuting, now: number): Fact[] {
  const prep = outing.prep ?? EMPTY_PREP;
  const read = BULLETIN_SERVICES.flatMap((service) => prep.bulletins[service] ?? []).filter((bulletin) => bulletin.place === placeKey(prep.place));
  const zones = keptZones(outing).map((zone): Fact => ({
    text: [zoneSentence(zone, outing.details.date, now), zoneProblems(zone, outing.details.date, now)].filter(Boolean).join(" "),
  }));
  if (!read.length) return zones.length ? zones : [lack(t.noBulletin, "conditions")];
  return [...read.map((bulletin) => {
    const until = new Intl.DateTimeFormat("fr-FR", { timeZone: BULLETIN_ZONES[bulletin.service], day: "numeric", month: "long", hour: "2-digit", minute: "2-digit" }).format(bulletin.validTo).replace(":", " h ");
    const { state } = bulletinStanding(bulletin, outing.details.date, now);
    return { text: [t.bulletin(t.services[bulletin.service], bulletin.zone, momentText(bulletin.readAt), until), state === "expire" && t.expired, coverage(outing, bulletin, now)].filter(Boolean).join(" ") };
  }), ...zones];
}

function altitudeFacts(outing: SavedOuting, { track, trackFailed }: Known): Fact[] {
  if (!outing.main) return [lack(t.noTrack, "lieu")];
  if (!track) return [trackFailed ? lack(t.unreadable, "lieu") : { text: t.reading }];
  let low = Infinity;
  let high = -Infinity;
  let points = 0;
  let without = 0;
  for (const segment of track.segments) for (const { ele } of segment.points) {
    points += 1;
    if (ele === null) {
      without += 1;
      continue;
    }
    low = Math.min(low, ele);
    high = Math.max(high, ele);
  }
  if (high === -Infinity) return [lack(t.noElevation, "lieu")];
  const range = t.altitudes(formatElevation(low), formatElevation(high));
  return [{ text: without ? `${range} ${t.partial(without, points)}` : range }];
}

type Value = "temperature" | "highest" | "gusts" | "precipitation" | "snowfall" | "freezing" | "storm" | "fog";
type Slot = WeatherCopy["slots"][number];

const FIELDS: Record<Exclude<Value, "storm" | "fog">, (slot: Slot) => (number | null)[]> = {
  temperature: (slot) => [slot.lowestTemperature, slot.highestTemperature],
  highest: (slot) => [slot.highestTemperature],
  gusts: (slot) => [slot.strongestGust.value],
  precipitation: (slot) => [slot.precipitation],
  snowfall: (slot) => [slot.snowfall],
  freezing: (slot) => [slot.lowestFreezing, slot.highestFreezing],
};

/** Une valeur ne se dit jamais sans les heures et les créneaux qui lui manquent. */
function weatherLine(copy: WeatherCopy, value: Value): string[] {
  const hours = copy.slots.reduce((total, slot) => total + slot.missing, 0);
  const gap = hours > 0 ? t.missingHours(hours) : "";
  const said = (line: string, ...more: string[]) => [line, gap, ...more].filter(Boolean).join(" ");
  if (value === "storm" || value === "fog") {
    const found = phenomenaOf(copy, value === "storm" ? STORM_CODES : FOG_CODES);
    if (!found.length) return [said(value === "storm" ? t.noStorm : t.noFog)];
    return found.map(({ code, from, to }) => {
      const range = rangeText(from, to, copy.timezone);
      return said(value === "storm" ? t.storm(range, code) : t.fog(range));
    });
  }
  const read = copy.slots.map(FIELDS[value]);
  const present = read.flat().filter((found): found is number => found !== null);
  if (!present.length) return [said(t.notProvided[value])];
  // Un créneau entièrement absent est déjà compté dans les heures manquantes.
  const unnamed = copy.slots.filter((slot, i) => slot.missing < 5 && read[i].includes(null)).map((slot) => t.slots[slot.id]);
  const gaps = unnamed.length ? t.missingSlots(unnamed.join(", ")) : "";
  const whole = !hours && !unnamed.length;
  const low = Math.min(...present);
  const high = Math.max(...present);
  const sum = number(present.reduce((a, b) => a + b, 0));
  const line = {
    temperature: () => t.temperature(number(low), number(high)),
    highest: () => t.highest(number(high)),
    gusts: () => t.gusts(number(Math.round(high))),
    precipitation: () => t.precipitation(sum, whole),
    snowfall: () => t.snowfall(sum, whole),
    freezing: () => t.freezing(formatElevation(low), formatElevation(high)),
  }[value]();
  return [said(line, gaps)];
}

const emptySlot = (slot: Slot) => slot.missing > 0 && !slot.phenomena.length && Object.values(FIELDS).every((read) => read(slot).every((found) => found === null));

function forecastFacts(outing: SavedOuting, now: number, values: Value[]): Fact[] {
  const { date } = outing.details;
  const period = outing.prep?.period;
  if (!date && !period) return [lack(t.noDay, "lieu")];
  const today = localDay(new Date(now));
  const kept = keptForecast(outing);
  if (!kept) return (date || period!.to) < today ? [lack(t.pastDate, "lieu")] : [lack(t.noForecast, "meteo")];
  const { copy, askedAt, day } = kept;
  const head = t.forecast(momentText(askedAt), longDate(day), copy.elevation === null ? null : formatElevation(copy.elevation));
  const lines = copy.slots.every(emptySlot) ? [t.noHour] : values.flatMap((value) => weatherLine(copy, value));
  return [day < today ? `${head} ${t.pastDay}` : head, ...lines].map((text) => ({ text }));
}

const startFacts = (outing: SavedOuting): Fact[] => {
  const start = departure(outing);
  return [start ? { text: t.start(hour(start)) } : lack(t.noStart, "organisation")];
};

/** Noms des glaciers croisés, et ce qui n'a pas été lu. Sans lecture valable, le dit et mène au bloc du terrain. */
function glacierFacts(relief: TrackTerrain | undefined): Fact[] {
  if (!relief) return [lack(t.glacierUnknown, "terrain")];
  const { glaciers } = relief;
  const names = [...new Set(glaciers.crossed.map((item) => item.name || frTerrain.unnamed))];
  const cut = glaciers.crossedTotal - glaciers.crossed.length;
  const unread = [
    cut > 0 ? frTerrain.cut(cut, frTerrain.cutCrossed[0], frTerrain.cutCrossed[1]) : "",
    glaciers.failed.length ? frTerrain.notRead(glaciers.failed.map((id) => frTerrain.sourceName[id])) : "",
    glaciers.truncated ? frTerrain.truncated : "",
    glaciers.uncoveredM >= 1 ? frTerrain.uncoveredShort(formatDistance(glaciers.uncoveredM)) : "",
    glaciers.border.length ? frTerrain.border(glaciers.border) : "",
  ].filter(Boolean);
  const answered = glaciers.asked.some((id) => !glaciers.failed.includes(id));
  const head = names.length ? frTerrain.crossedNames(names) : answered ? t.glacierUnread : t.glacierUnknown;
  return [{ text: [head, ...unread].join(" ") }];
}

/** La longueur à 30° ou plus sous la trace, ses altitudes et ses orientations ; jamais un seuil de glissade. */
function steepFacts(relief: TrackTerrain | undefined, forAvalanche: boolean): Fact[] {
  if (!relief) return [lack(t.terrainUnread, "terrain")];
  const { slopes } = relief;
  if (slopes.status !== "ok") return [{ text: slopes.status === "too-wide" ? frTerrain.slopesTooWide : frTerrain.slopesFailed }];
  const unread = slopes.unreadM > 0 ? frTerrain.unread(formatDistance(slopes.unreadM)) : "";
  if (!slopes.total) return [{ text: [unread, unread ? frTerrain.noneSteepRead(STEEP_SLOPE) : frTerrain.noneSteep(STEEP_SLOPE)].filter(Boolean).join(" ") }];
  const low = Math.min(...slopes.portions.map((portion) => portion.lowM));
  const high = Math.max(...slopes.portions.map((portion) => portion.highM));
  const aspects = [...new Set(slopes.portions.flatMap((portion) => portion.aspects))].map((aspect) => ASPECT_WORDS[aspect]).join(", ");
  const line = t.steepUnder(formatDistance(slopes.steepM), frTerrain.altitude(formatElevation(low), formatElevation(high)), aspects);
  const cut = slopes.total > slopes.portions.length ? t.steepCut(slopes.portions.length, slopes.total) : "";
  return [{ text: [line, cut, forAvalanche ? frTerrain.above : "", unread, frTerrain.readOn(momentText(relief.readAt))].filter(Boolean).join(" ") }];
}

/** Altitude, jour et heure de lecture des valeurs au point haut, comme `TopValues.tsx`. */
function topHead(top: TopRead, { day, levels }: DayPart): string {
  const high = levels.at(-1);
  return high ? `${topTexts.dayTitle(longDate(day), formatWhole(high.elevation))}, lu ${momentText(top.askedAt)}.` : "";
}

const topValue = (found: number | null, unit: string) => (found === null ? topTexts.missing : `${formatWhole(found)} ${unit}`);
const topRangeText = (low: number | null, high: number | null, unit: string) => (low === null || high === null ? topTexts.missing : topTexts.range(formatWhole(low), formatWhole(high), unit));
/** Une heure manquante se lit à côté de la valeur, comme `TopValues.tsx`. */
const topHoles = (text: string, missing: number, expected: number) => (missing > 0 ? `${text} (${topTexts.holes(missing, expected)})` : text);

/** Froid : l'indice de refroidissement éolien le plus bas au point haut, avec le vent et la température. */
function froidTopFacts(top: TopRead, part: DayPart): Fact[] {
  const high = part.levels.at(-1);
  if (!high) return [];
  const hourAt = (time: number) => formatHour(time, top.values.timezone);
  const { value: feelsValue, time: feelsTime } = high.feels;
  const feelsText = feelsValue !== null
    ? topHoles(`${topValue(feelsValue, "")} ${topTexts.at(hourAt(feelsTime!))}`, high.feelsMissing, high.expected)
    : high.feelsMissing ? topHoles(topTexts.missing, high.feelsMissing, high.expected) : topTexts.feelsNone;
  const gustText = topHoles(high.gust.value !== null ? `${topValue(high.gust.value, "km/h")} ${topTexts.at(hourAt(high.gust.time!))}` : topTexts.missing, high.gustMissing, high.expected);
  const airText = topHoles(topRangeText(high.temperatureMin, high.temperatureMax, "°C"), high.missing, high.expected);
  const during = top.values.during && part.day === top.values.day ? ` ${duringText(top.values.during, top.values.timezone)}` : "";
  return [{ text: `${topHead(top, part)} ${topTexts.feels} : ${feelsText}.${during} ${topTexts.gust} : ${gustText}. ${topTexts.temperature} : ${airText}.` }];
}

/** Rafales au point haut ; sans aucune valeur lue là-haut, `null` : la prévision du lieu reste. */
function gustTopFacts(top: TopRead | undefined): Fact[] | null {
  if (!top || dayParts(top.values).every((part) => part.levels.at(-1)?.gust.value == null)) return null;
  return dayParts(top.values).map((part) => {
    const high = part.levels.at(-1)!;
    const { value, time } = high.gust;
    const said = value === null ? topTexts.missing : `${topValue(value, "km/h")} ${topTexts.at(formatHour(time!, top.values.timezone))}`;
    return { text: `${topHead(top, part)} ${topTexts.gust} : ${topHoles(said, high.gustMissing, high.expected)}.` };
  });
}

/** Neige humide : la nuit au point haut, sans y lire une observation du regel. */
function nightTopFacts(top: TopRead): Fact[] {
  const { night, timezone } = top.values;
  const high = top.values.levels.at(-1);
  if (!high) return [];
  const dateOf = (at: number) => longDate(new Intl.DateTimeFormat("en-CA", { timeZone: timezone, year: "numeric", month: "2-digit", day: "2-digit" }).format(at * 1000));
  const air = topHoles(topRangeText(night.temperatureMin, night.temperatureMax, "°C"), night.missing, night.expected);
  const cloud = topHoles(night.cloud === null ? topTexts.missing : `${night.cloud} %`, night.cloudMissing, night.expected);
  const freezing = topHoles(topRangeText(night.freezingMin, night.freezingMax, "m"), night.freezingMissing, night.expected);
  const line = topTexts.night(dateOf(night.from), dateOf(night.to), formatWhole(high.elevation), air, cloud, freezing);
  const window = [topTexts.nightWindow(night.until.replace(":", " h ")), ...(night.cut ? [topTexts.nightCut] : [])].join(" ");
  return [{ text: `${line} ${window} ${topTexts.nightLimit}` }];
}

/** Pierres : l'isotherme 0 °C au point haut. */
function pierresTopFacts(top: TopRead, part: DayPart): Fact[] {
  const high = part.levels.at(-1);
  if (!high) return [];
  const freezing = topHoles(topRangeText(high.freezingMin, high.freezingMax, "m"), high.freezingMissing, high.expected);
  return [{ text: `${topHead(top, part)} ${topTexts.freezing} : ${freezing}.` }];
}

/** Orage : les heures d'orage lues aux altitudes de la trace. */
function orageTopFacts(top: TopRead, part: DayPart): Fact[] {
  const { storm, levels } = part;
  const { timezone } = top.values;
  const hourAt = (time: number) => formatHour(time, timezone);
  const stormText = storm.hours.length
    ? topTexts.storm(storm.hours.map((found) => topTexts.stormHour(hourAt(found.time), found.code)).join(", "))
    : storm.known ? topTexts.noStorm : topTexts.stormUnknown;
  const gaps = levels.filter((level) => level.codeMissing > 0).map((level) => topTexts.stormHoles(topTexts.roles[level.role], level.codeMissing, level.expected));
  return [{ text: [topHead(top, part), stormText, ...gaps, topTexts.stormFlat].filter(Boolean).join(" ") }];
}

export function factsFor(danger: DangerId, outing: SavedOuting, known: Known): Fact[] {
  const { now, relief, top } = known;
  const bulletin = () => bulletinFacts(outing, now);
  const altitudes = () => altitudeFacts(outing, known);
  const kept = keptForecast(outing);
  // Un orage prévu au lieu reste dit quand les points de la trace n'en lisent pas.
  const stormAtPlace = kept !== null && hasStorm(kept.copy);
  const forecast = (...values: Value[]) => forecastFacts(outing, now, values);
  const eachDay = (read: (top: TopRead, part: DayPart) => Fact[]) => (top ? dayParts(top.values).flatMap((part) => read(top, part)) : []);
  const topGusts = gustTopFacts(top);
  switch (danger) {
    case "plaque": return [...bulletin(), ...altitudes(), ...(topGusts ? [...topGusts, ...forecast("snowfall", "freezing")] : forecast("snowfall", "gusts", "freezing")), ...steepFacts(relief, true)];
    case "neige-humide": return [...bulletin(), ...altitudes(), ...(top ? [...nightTopFacts(top), ...forecast("temperature", "precipitation")] : forecast("temperature", "precipitation", "freezing")), ...startFacts(outing), ...steepFacts(relief, true)];
    case "corniche": return [{ text: t.notSpotted }, ...(topGusts ?? forecast("gusts"))];
    case "crevasse": return glacierFacts(relief);
    case "serac": return [{ text: t.notSpotted }];
    case "glissade": return [...altitudes(), ...forecast("temperature", "freezing"), ...steepFacts(relief, false)];
    case "chute-rocher": return altitudes();
    case "pierres": return [...altitudes(), ...(top ? eachDay(pierresTopFacts) : forecast("freezing"))];
    case "orage": return [...eachDay(orageTopFacts), ...(!top || stormAtPlace ? forecast("storm") : []), ...startFacts(outing)];
    case "froid": return [...altitudes(), ...(top ? eachDay(froidTopFacts) : forecast("temperature", "gusts"))];
    case "brouillard": return forecast("fog");
    case "chaleur": return forecast("highest");
    case "crue": return forecast("precipitation", "freezing");
    case "fatigue": return [...startFacts(outing), ...altitudes()];
  }
}
