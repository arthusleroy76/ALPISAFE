/**
 * BD TOPO de l'IGN, attribut `periode_de_fermeture` : fermeture saisonnière habituelle, jamais l'état du jour.
 * Un attribut vide ne dit rien (le Tourmalet est vide).
 */
import { number, object, text } from "@/shared/validation/read";
import { distanceM, RADIUS_KM, type LatLng } from "@/features/routes-et-cols/logique/events";

export type Period = { cycle?: string; periode?: string; debut?: string; fin?: string; activite?: string };
export type Closure = { road: string | null; periods: Period[]; distanceM: number; modified: string | null };
export type Closures = { list: Closure[]; truncated: boolean };

const COUNT = 3000;
const round = (degrees: number) => Number(degrees.toFixed(2));

/** Seul un rectangle arrondi à environ 1 km part à l'IGN. L'attribut porte aussi sur des sentiers et des bacs : routes seulement. */
export function closuresUrl(base: string, { lat, lng }: LatLng) {
  const dLat = RADIUS_KM / 111;
  const dLng = dLat / Math.cos((lat * Math.PI) / 180);
  const box = [lng - dLng, lat - dLat, lng + dLng, lat + dLat].map(round).join(",");
  return `${base}?${new URLSearchParams({
    SERVICE: "WFS", VERSION: "2.0.0", REQUEST: "GetFeature", TYPENAMES: "BDTOPO_V3:troncon_de_route", OUTPUTFORMAT: "application/json",
    SRSNAME: "CRS:84", COUNT: String(COUNT), PROPERTYNAME: "cpx_numero,cpx_toponyme_route_nommee,periode_de_fermeture,date_modification,geometrie",
    CQL_FILTER: `periode_de_fermeture IS NOT NULL AND nature LIKE 'Route%' AND BBOX(geometrie,${box},'CRS:84')`,
  })}`;
}

/** L'attribut est un texte JSON libre ; les mentions de péage n'annoncent aucune fermeture. */
function periodsOf(value: unknown): Period[] {
  let read: unknown;
  try {
    read = JSON.parse(text(value));
  } catch {
    return [];
  }
  if (!Array.isArray(read)) return [];
  return read.flatMap((raw) => {
    const period = object(raw);
    if (text(period.restriction) === "péage") return [];
    const kept = Object.fromEntries((["cycle", "periode", "debut", "fin", "activite"] as const).flatMap((key) => (text(period[key]) ? [[key, text(period[key])]] : [])));
    return Object.keys(kept).length ? [kept as Period] : [];
  });
}

/** `null` : réponse illisible. Une ligne par route et période, au tronçon le plus proche. */
export function parseClosures(json: unknown, from: LatLng): Closures | null {
  const { features, numberMatched, numberReturned } = object(json);
  if (!Array.isArray(features)) return null;
  const kept = new Map<string, Closure>();
  for (const raw of features) {
    const properties = object(object(raw).properties);
    const coordinates = object(object(raw).geometry).coordinates;
    const periods = periodsOf(properties.periode_de_fermeture);
    if (!periods.length || !Array.isArray(coordinates)) continue;
    const distances = coordinates.flatMap((point: unknown) => {
      const [lng, lat] = Array.isArray(point) ? point : [];
      return number(lat) === null || number(lng) === null ? [] : [distanceM(from, { lat: lat as number, lng: lng as number })];
    });
    const nearest = Math.min(...distances);
    if (!(nearest <= RADIUS_KM * 1000)) continue;
    const road = text(properties.cpx_numero) || text(properties.cpx_toponyme_route_nommee) || null;
    const modified = text(properties.date_modification).slice(0, 10) || null;
    const key = `${road}|${JSON.stringify(periods)}`;
    const before = kept.get(key);
    kept.set(key, {
      road, periods,
      distanceM: Math.min(nearest, before?.distanceM ?? nearest),
      modified: (modified ?? "") > (before?.modified ?? "") ? modified : before?.modified ?? modified,
    });
  }
  const truncated = (number(numberMatched) ?? 0) > (number(numberReturned) ?? 0);
  return { list: [...kept.values()].sort((a, b) => a.distanceM - b.distanceM), truncated };
}
