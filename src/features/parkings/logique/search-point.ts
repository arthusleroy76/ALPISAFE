/** D'où part la recherche de parkings et d'arrêts d'une sortie. */
import { trackStart, type LatLng, type Start } from "./parkings";

export type SearchFrom =
  | { kind: "waiting" }
  | { kind: "start"; point: Start }
  | { kind: "place"; point: LatLng; massif: boolean; unreadable: boolean };

/** `segments` à `null` sans `unreadable` : la trace jointe n'est pas encore lue. */
export function searchFrom(
  place: LatLng & { kind: string },
  attached: boolean,
  segments: Parameters<typeof trackStart>[0] | null,
  unreadable: boolean,
): SearchFrom {
  if (attached && !unreadable && !segments) return { kind: "waiting" };
  const start = attached && segments ? trackStart(segments) : null;
  if (start) return { kind: "start", point: start };
  return { kind: "place", point: { lat: place.lat, lng: place.lng }, massif: place.kind === "massif", unreadable: attached && unreadable };
}
