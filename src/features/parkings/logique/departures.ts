/**
 * Départs d'un arrêt suisse (transport.opendata.ch). Les heures sont lues telles que le service les écrit,
 * à l'heure suisse : aucune conversion, la nuit du changement d'heure comprise.
 */
import { inOutline } from "@/features/itineraires/logique/closures";
import type { LatLng } from "@/features/parkings/logique/parkings";
import type { StopKind } from "@/features/parkings/logique/stops";
import { number, object, text } from "@/shared/validation/read";
import { haversineM } from "@/shared/trace/stats";

/** Écart maximal entre l'arrêt dessiné dans OpenStreetMap et celui de l'horaire suisse. */
const MATCH_M = 50;
/** Au-delà, le service répond une liste vide (il garde environ trois mois) : on ne l'appelle pas. */
export const HORIZON_DAYS = 80;
export const PAGE_SIZE = 100;
export const MAX_PAGES = 3;
/** La journée va de 04 h à 04 h le lendemain : un car de nuit reste avec la veille. */
export const DAY_STARTS = "04:00";

export type Station = { id: string; name: string };
/** `at` : « AAAA-MM-JJTHH:mm », heure suisse. */
export type Call = { at: string; line: string; to: string; cancelled: boolean; delayMin: number | null };
export type Passage = Call & { time: string; nextNight: boolean; arrival: boolean; station: string };

/** Contour simplifié (1,4 km au plus d'écart) : près de la frontière, l'appariement à 50 m tranche. */
export const inSwitzerland = ({ lat, lng }: LatLng) => inOutline({ lat, lon: lng });

/** Valeurs de `icon` compatibles avec chaque type d'arrêt d'OpenStreetMap ; un `icon` absent est toléré. */
const ICONS: Record<StopKind, string[]> = {
  station: ["train"],
  halt: ["train"],
  bus_station: ["bus", "tram"],
  bus: ["bus", "tram"],
  tram: ["tram", "bus"],
  ferry: ["ship"],
  lift: ["cableway"],
};

/** `null` : réponse illisible, à ne pas confondre avec aucun arrêt correspondant. */
export function matchStations(json: unknown, at: LatLng, kind: StopKind): Station[] | null {
  const { stations } = object(json);
  if (!Array.isArray(stations)) return null;
  return stations.flatMap((raw) => {
    const found = object(raw);
    const position = object(found.coordinate);
    // Le service écrit la latitude dans `x`, la longitude dans `y`.
    const lat = number(position.x);
    const lon = number(position.y);
    const id = text(found.id);
    const icon = text(found.icon);
    if (!id || lat === null || lon === null || (icon && !ICONS[kind].includes(icon))) return [];
    return haversineM({ lat: at.lat, lon: at.lng }, { lat, lon }) <= MATCH_M ? [{ id, name: text(found.name) }] : [];
  });
}

/** `null` : station inconnue ou tableau absent, donc un échec et non une liste vide. */
export function readBoard(json: unknown): { name: string; passages: Call[] } | null {
  const { station, stationboard } = object(json);
  const name = text(object(station).name);
  if (!name || !Array.isArray(stationboard)) return null;
  const passages = stationboard.flatMap((raw) => {
    const row = object(raw);
    const stop = object(row.stop);
    const at = text(stop.departure).slice(0, 16);
    if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(at)) return [];
    const category = text(row.category);
    const code = text(row.number);
    const delay = number(stop.delay);
    return [{
      at,
      line: [category === "B" ? "Bus" : category, code].filter(Boolean).join(" "),
      to: text(row.to),
      cancelled: row.cancelled === true,
      delayMin: delay,
    }];
  });
  return { name, passages };
}

const DAY_MS = 86_400_000;
const isDay = (value: string) => /^\d{4}-\d{2}-\d{2}$/.test(value) && !Number.isNaN(Date.parse(value));
export const nextDay = (day: string) => new Date(Date.parse(day) + DAY_MS).toISOString().slice(0, 10);

/** La date de la sortie, sinon aujourd'hui : jamais une date passée. */
export const departureDay = (outingDate: string, today: string) => (isDay(outingDate) && outingDate >= today ? outingDate : today);

export const tooFarAhead = (day: string, today: string) => (Date.parse(day) - Date.parse(today)) / DAY_MS > HORIZON_DAYS;

/** La date du jour en Suisse. */
export const swissToday = (now: number) => new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Zurich" }).format(now);
