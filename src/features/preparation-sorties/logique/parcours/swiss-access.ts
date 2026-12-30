/** Le bloc des chemins suisses a-t-il sa place : la trace lisible décide, sinon le lieu. */
import { entersSwitzerland } from "@/features/itineraires/logique/closures";

export const concernsSwitzerland = (place: { lat: number; lng: number }, segments: Array<{ points: Array<{ lat: number; lon: number }> }> | null): boolean =>
  entersSwitzerland(segments ? segments.map((segment) => segment.points) : [[{ lat: place.lat, lon: place.lng }]]);
