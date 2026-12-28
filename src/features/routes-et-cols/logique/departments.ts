/** Rectangles larges autour des départements dont AlpiSafe relie le site des routes : assez pour choisir un lien, pas pour dire où l'on est. */
import { RADIUS_KM, type LatLng } from "@/features/routes-et-cols/logique/events";

const BOXES = {
  savoie: { south: 45.05, north: 45.94, west: 5.62, east: 7.19 },
  hauteSavoie: { south: 45.68, north: 46.41, west: 5.8, east: 7.04 },
  isere: { south: 44.7, north: 45.7, west: 4.74, east: 6.36 },
  hautesAlpes: { south: 44.19, north: 45.13, west: 5.42, east: 7.08 },
};

export type Department = keyof typeof BOXES;

export function departmentsNear({ lat, lng }: LatLng): Department[] {
  const dLat = RADIUS_KM / 111;
  const dLng = dLat / Math.cos((lat * Math.PI) / 180);
  return (Object.keys(BOXES) as Department[]).filter((name) => {
    const box = BOXES[name];
    return lat >= box.south - dLat && lat <= box.north + dLat && lng >= box.west - dLng && lng <= box.east + dLng;
  });
}
