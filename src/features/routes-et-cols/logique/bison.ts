/** Bison Futé (DATEX II, Licence Ouverte 2.0) : réseau national non concédé, plus quelques routes départementales. */
import { readXml, XmlError } from "@/shared/validation/light";
import { object, text } from "@/shared/validation/read";
import { clip, isOver, type LatLng, type NatureKey, type RoadEvent } from "@/features/routes-et-cols/logique/events";

export type BisonFile = { publishedAt: number; events: RoadEvent[] };

/** Les jumeaux d'une fermeture diffèrent parfois de quelques minutes : le jour suffit à les réunir. */
const dayOf = (time: number | null) => (time === null ? null : Math.floor(time / 86_400_000));
const list = (value: unknown): unknown[] => (value === undefined ? [] : Array.isArray(value) ? value : [value]);
const at = (value: unknown, ...path: string[]) => path.reduce((node, key) => object(node)[key], value);
const instant = (value: unknown) => {
  const time = Date.parse(text(value));
  return Number.isNaN(time) ? null : time;
};
/** `values/value` d'un champ multilingue DATEX : la première valeur écrite. */
const said = (value: unknown) => {
  const first = list(at(value, "values", "value"))[0];
  return text(typeof first === "object" ? object(first)["#text"] : first) || null;
};

const BY_TYPE: Record<string, NatureKey> = {
  closedPermanentlyForTheWinter: "winterClosed", roadClosed: "closed", laneClosures: "laneClosed", singleAlternateLineTraffic: "alternating",
  contraflow: "contraflow", narrowLanes: "narrowed", weightRestrictionInOperation: "weight", followLocalDiversion: "detour", useExit: "detour",
  doNotUseEntry: "entryClosed", doNotUseExit: "exitClosed", speedRestrictionInOperation: "speed", rockfalls: "rockfall", subsidence: "subsidence",
  noOvertaking: "overtaking",
};
const TYPE_FIELDS = [
  "roadOrCarriagewayOrLaneManagementType", "reroutingManagementType", "speedManagementType", "environmentalObstructionType",
  "generalInstructionToRoadUsersType",
];
const BY_RECORD: Record<string, NatureKey> = {
  MaintenanceWorks: "works", ConstructionWorks: "works", VehicleObstruction: "stoppedVehicle", Accident: "accident",
  WeatherRelatedRoadConditions: "weather", InfrastructureDamageObstruction: "surface", GeneralObstruction: "obstacle",
  EnvironmentalObstruction: "obstacle", AnimalPresenceObstruction: "animals",
};
/** « Mesure de circulation » non précisée : seul le texte dit que la route est coupée. */
const CUT = /\b(fermeture|coupure|route (fermée|coupée|barrée))/i;

function natureOf(record: Record<string, unknown>, description: string | null): NatureKey {
  for (const field of TYPE_FIELDS) {
    const key = BY_TYPE[text(record[field])];
    if (key) return key;
  }
  const kind = text(record["@type"]).replace(/^\w+:/, "");
  if (kind === "WeatherRelatedRoadConditions" && text(record.drivingConditionType) === "impossible") return "snowBlocked";
  if (kind === "GeneralNetworkManagement" && description && CUT.test(description)) return "closed";
  return BY_RECORD[kind] ?? "other";
}

function comments(record: Record<string, unknown>) {
  const all = list(record.generalPublicComment).map((comment) => ({ kind: text(object(comment).commentType), value: said(object(comment).comment) }));
  const description = all.find((comment) => comment.kind === "description")?.value?.replace(/\s*La mesure est obligatoire\.?/gi, "").trim() || null;
  const located = all.find((comment) => comment.kind === "locationDescriptor" && /^(situé|Point particulier)/i.test(comment.value ?? ""))?.value ?? null;
  return { description, located: located?.replace(/^Point particulier\s*:\s*/i, "") ?? null };
}

/** Points du tronçon, commune et numéro de route, quelle que soit la forme de localisation. */
function location(group: unknown) {
  const nodes = [
    at(group, "tpegPointLocation", "point"), at(group, "tpegPointLocation", "from"), at(group, "tpegPointLocation", "to"),
    at(group, "tpegLinearLocation", "from"), at(group, "tpegLinearLocation", "to"),
  ];
  const points: LatLng[] = [];
  let town: string | null = null;
  let road: string | null = null;
  for (const node of nodes) {
    const lat = Number(text(at(node, "pointCoordinates", "latitude")) || Number.NaN);
    const lng = Number(text(at(node, "pointCoordinates", "longitude")) || Number.NaN);
    if (Number.isFinite(lat) && Number.isFinite(lng)) points.push({ lat, lng });
    for (const name of list(object(node).name)) {
      const value = said(object(name).descriptor);
      const kind = text(object(name).tpegOtherPointDescriptorType);
      if (kind === "townName") town ??= value;
      if (kind === "linkName") road ??= value;
    }
  }
  // « N0024 » : le numéro écrit comme sur les panneaux.
  road ??= text(at(group, "linearWithinLinearElement", "linearElement", "roadNumber")).replace(/^([A-Z]+)0+/, "$1") || null;
  return { points, town, road };
}

function periodsOf(specification: unknown) {
  const names = (key: string) => list(object(specification)[key]).map((period) => said(object(period).periodName)).filter(Boolean);
  const during = [...new Set(names("validPeriod"))].join(", ");
  const except = [...new Set(names("exceptionPeriod"))].join(", ");
  return [during, except && `sauf ${except}`].filter(Boolean).join(" ; ") || null;
}

function readRecord(raw: unknown, situation: string): RoadEvent | null {
  const record = object(raw);
  // L'émetteur peut déclarer un événement terminé sans donner de date de fin.
  const lifecycle = object(at(record, "management", "lifeCycleManagement"));
  if (text(lifecycle.end) === "true" || text(lifecycle.cancel) === "true") return null;
  const specification = at(record, "validity", "validityTimeSpecification");
  const { points, town, road } = location(record.groupOfLocations);
  if (points.length === 0) return null;
  const { description, located } = comments(record);
  const end = instant(object(specification).overallEndTime);
  const start = instant(object(specification).overallStartTime);
  return {
    id: `bison-${situation}-${road}-${dayOf(start)}-${dayOf(end)}`,
    source: "bison",
    natures: [natureOf(record, description)],
    road,
    place: [town, located].filter(Boolean).join(" · ") || null,
    text: description ? [clip(description)] : [],
    lang: "fr",
    start,
    end,
    endAt: end,
    periods: periodsOf(specification),
    published: instant(record.situationRecordVersionTime),
    emitter: text(at(record, "source", "sourceIdentification")) || null,
    points,
  };
}

const flat = (value: string) => value.replace(/\s+/g, " ").toLowerCase();

/** Chaque texte différent reste ; un texte contenu dans un autre ne se répète pas. */
function addText(texts: string[], added: string) {
  if (texts.some((paragraph) => flat(paragraph).includes(flat(added)))) return;
  const first = texts.findIndex((paragraph) => flat(added).includes(flat(paragraph)));
  const others = texts.filter((paragraph) => !flat(added).includes(flat(paragraph)));
  others.splice(first === -1 ? others.length : first, 0, added);
  texts.splice(0, texts.length, ...others);
}

/** Les enregistrements jumeaux d'une situation (même route, mêmes jours) ne font qu'un événement. */
function merge(into: RoadEvent, other: RoadEvent) {
  into.natures = [...new Set([...into.natures, ...other.natures])];
  for (const paragraph of other.text) addText(into.text, paragraph);
  into.place ??= other.place;
  into.periods ??= other.periods;
  into.points.push(...other.points);
  into.end = into.end === null || other.end === null ? null : Math.max(into.end, other.end);
  into.endAt = into.end;
}

/** `null` : fichier illisible, à ne pas confondre avec un réseau sans événement. Les événements finis à `now` sont écartés. */
export function parseBisonFute(source: string, now: number): BisonFile | null {
  let document: unknown;
  try {
    document = readXml(source, { attributePrefix: "@", stripNamespaces: true });
  } catch (error) {
    if (error instanceof XmlError) return null;
    throw error;
  }
  const publication = at(document, "Envelope", "Body", "d2LogicalModel", "payloadPublication");
  const publishedAt = instant(object(publication).publicationTime);
  if (publishedAt === null) return null;
  const events = new Map<string, RoadEvent>();
  for (const situation of list(object(publication).situation)) {
    for (const raw of list(object(situation).situationRecord)) {
      const event = readRecord(raw, text(object(situation)["@id"]));
      if (!event || isOver(event, now)) continue;
      const before = events.get(event.id);
      if (before) merge(before, event);
      else events.set(event.id, event);
    }
  }
  return { publishedAt, events: [...events.values()] };
}
