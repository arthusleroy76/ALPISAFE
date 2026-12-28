/** La carte d'observation et le texte à copier, à partir des mêmes champs. */
import { observationTexts as t } from "@/shared/i18n/fr-observations";
import { daysAgo, isRecent, kindsOf, type Kind } from "./fraicheur";
import { SIGNS, type Observation, type Sign, type Spot } from "./observation";

/** Ce qu'un brouillard peut cacher : un « non » n'y vaut rien. */
const HIDDEN_BY_WEATHER: readonly Sign[] = ["avalanche", "windSlab", "glide"];

const pad = (value: number) => String(value).padStart(2, "0");

export function dayText(iso: string, now: number): string {
  const date = new Date(iso);
  const year = date.getFullYear() === new Date(now).getFullYear() ? "" : `/${date.getFullYear()}`;
  return `${pad(date.getDate())}/${pad(date.getMonth() + 1)}${year}`;
}

export function whenText(iso: string, now: number): string {
  const date = new Date(iso);
  return `${dayText(iso, now)} vers ${date.getHours()} h ${pad(date.getMinutes())}`;
}

export const coordinates = ({ lat, lng }: Spot) => `${lat.toFixed(3)}, ${lng.toFixed(3)}`;
export const altitudeText = (metres: number) => `env. ${metres} m`;
export const aspectText = (aspect: Observation["aspect"]) => (aspect === "flat" ? t.flat : `pente ${aspect}`);
export const distanceText = (metres: number) =>
  metres < 950 ? `${Math.max(100, Math.round(metres / 100) * 100)} m` : `${(metres / 1000).toFixed(1).replace(".", ",")} km`;
export const agoText = (iso: string, now: number) => t.ago(daysAgo(iso, now));

const avalancheDetails = ({ type, size, trigger, age }: Observation["avalanche"]) =>
  [t.short.type[type], t.short.size[size], t.short.trigger[trigger], t.short.age[age]].filter(Boolean);

function details(observation: Observation, sign: Sign): string[] {
  if (sign === "avalanche") return avalancheDetails(observation.avalanche);
  if (sign === "windSlab") return observation.windSlab.map((detail) => t.short.windSlab[detail]);
  if (sign === "wet") return observation.wet.map((detail) => t.short.wet[detail]);
  if (sign !== "newSnow") return [];
  const { cm, since } = observation.snow;
  return [cm === null ? "" : t.snowEstimate(cm), t.short.since[since]].filter(Boolean);
}

const isSign = (kind: Kind): kind is Sign => (SIGNS as readonly string[]).includes(kind);

function findingText(observation: Observation, kind: Kind): string {
  if (kind === "visibility") return t.visibilityLine(t.short.visibility[observation.visibility!]);
  if (kind === "wind") return t.windLine(t.short.wind[observation.wind!]);
  if (!isSign(kind)) return t.difficulties[kind];
  const name = t.signNames[kind];
  if (observation.signs[kind] === "no") {
    if (observation.visibility === "bad" && HIDDEN_BY_WEATHER.includes(kind)) return `${name} : ${t.nothingSeen}`;
    return `${name} : ${kind === "woum" ? t.notHeard : t.notSeen}`;
  }
  const more = details(observation, kind);
  return more.length ? `${name} : ${more.join(", ")}` : `${name} : ${t.yesShown}`;
}

export type FindingLine = { kind: Kind; text: string; old: boolean };

export const findingLines = (observation: Observation, now: number, kinds: Kind[] = kindsOf(observation)): FindingLine[] =>
  kinds.map((kind) => ({ kind, text: findingText(observation, kind), old: !isRecent(kind, observation, now) }));

const capitalised = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);

export function copyText(observation: Observation, now: number): string {
  const { signs, visibility, wind } = observation;
  const seen = [
    ...SIGNS.filter((sign) => signs[sign] === "yes").map((sign) => {
      const more = details(observation, sign);
      const joined = sign === "avalanche" ? more.join(", ") : more.join(" ; ");
      return joined ? `${t.short.sign[sign]} (${joined})` : t.short.sign[sign];
    }),
    ...observation.difficulties.map((difficulty) => t.difficulties[difficulty]),
  ];
  const none = SIGNS.filter((sign) => signs[sign] === "no");
  const hidden = visibility === "bad" ? none.filter((sign) => HIDDEN_BY_WEATHER.includes(sign)) : [];
  const unseen = none.filter((sign) => !hidden.includes(sign));
  const list = (title: string, names: string[], separator = ", ") => (names.length ? `${title} : ${names.join(separator)}` : "");
  const sky = [
    visibility ? `visibilité ${t.short.visibility[visibility]}` : "",
    wind ? `vent ${t.short.wind[wind]} (ressenti)` : "",
  ].filter(Boolean).join(", ");
  return [
    t.copy.warning,
    `Observé le ${whenText(observation.observedAt, now)} (${t.modes[observation.mode]})`,
    [observation.massif, `${coordinates(observation.point)}, ${altitudeText(observation.altitudeM)}, ${aspectText(observation.aspect)}`].filter(Boolean).join(" "),
    list("Vu", seen, " ; "),
    list(t.copy.hidden, hidden.map((sign) => t.short.sign[sign])),
    list(t.copy.unseen, unseen.map((sign) => t.short.sign[sign])),
    capitalised(sky),
    observation.note ? `Mot : ${observation.note}` : "",
    t.copy.rest,
  ].filter(Boolean).join("\n");
}
