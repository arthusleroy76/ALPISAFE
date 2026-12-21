/** Degrés décimaux à 5 décimales (environ 1 m), point décimal : lisible et collable dans une carte ou un message. */
export const formatCoordinate = (degrees: number): string => degrees.toFixed(5);

export type CopyablePoint = { lat: number; lon: number; accuracyM: number | null; measuredClock: string };

/** Texte copié : la position, l'heure de la mesure et sa précision, pour que celui qui la reçoit sache de quand elle date. */
export function copyableCoordinates({ lat, lon, accuracyM, measuredClock }: CopyablePoint): string {
  const accuracy = accuracyM === null ? "" : `, précision ± ${Math.round(accuracyM)} m`;
  return `${formatCoordinate(lat)}, ${formatCoordinate(lon)} (mesurée à ${measuredClock}${accuracy})`;
}
