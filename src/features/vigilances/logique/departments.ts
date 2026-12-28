/** Le département d'un point, d'après les contours de l'IGN réduits : sur l'appareil, aucune coordonnée envoyée. */
export type Ring = Array<[number, number]>;
export type Department = { code: string; name: string; rings: Ring[] };
export type LatLng = { lat: number; lng: number };

/** Près d'une limite, les deux départements sont lus : les contours sont simplifiés et une vigilance ne s'arrête pas à un trait. */
const NEAR_KM = 2;
/** Ce que le relais accepte au plus en une demande. */
export const MAX_DEPARTMENTS = 8;

function inside(ring: Ring, lng: number, lat: number) {
  let odd = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [[xi, yi], [xj, yj]] = [ring[i], ring[j]];
    if (yi > lat !== yj > lat && lng < ((xj - xi) * (lat - yi)) / (yj - yi) + xi) odd = !odd;
  }
  return odd;
}

/** Le point et huit voisins à 2 km. */
function around({ lat, lng }: LatLng): LatLng[] {
  const dLat = NEAR_KM / 111;
  const dLng = dLat / Math.cos((lat * Math.PI) / 180);
  return [0, -1, 1].flatMap((y) => [0, -1, 1].map((x) => ({ lat: lat + y * dLat, lng: lng + x * dLng })));
}

export function departmentsAt(points: LatLng[], departments: Department[]): Department[] {
  const probes = points.flatMap(around);
  return departments.filter(({ rings }) => rings.some((ring) => probes.some(({ lat, lng }) => inside(ring, lng, lat)))).slice(0, MAX_DEPARTMENTS);
}

/** Une trace en quelques dizaines de points, départ et arrivée compris : assez pour les départements qu'elle traverse. */
export function sampled<T>(points: T[], count = 40): T[] {
  if (points.length <= count) return points;
  return Array.from({ length: count }, (_, index) => points[Math.round((index * (points.length - 1)) / (count - 1))]);
}
