/** Degrés décimaux à 5 décimales (environ 1 m), point décimal : lisible et collable dans une carte ou un message. */
export const formatCoordinate = (degrees: number): string => degrees.toFixed(5);

const clockOf = (date: Date) => date.toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" });
const sameLocalDay = (a: Date, b: Date) => a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();

/**
 * Un instant dans le fuseau de l'appareil : l'heure seule le même jour, sinon le jour et l'heure.
 * Un partage dure jusqu'à 72 h : « 14:02 » seul ne dirait pas si c'est aujourd'hui ou hier.
 */
export function formatInstant(iso: string, nowMs: number): string {
  const date = new Date(iso);
  if (sameLocalDay(date, new Date(nowMs))) return clockOf(date);
  return `${date.toLocaleDateString("fr-FR", { weekday: "short", day: "2-digit", month: "2-digit" })} à ${clockOf(date)}`;
}

export type CopyablePoint = { lat: number; lon: number; accuracyM: number | null; measuredAt: string };

/** Texte copié : la position, le jour et l'heure de la mesure et sa précision, pour que celui qui la reçoit plus tard sache de quand elle date. */
export function copyableCoordinates({ lat, lon, accuracyM, measuredAt }: CopyablePoint): string {
  const date = new Date(measuredAt);
  const day = date.toLocaleDateString("fr-FR", { day: "2-digit", month: "2-digit" });
  const accuracy = accuracyM === null ? "" : `, précision ± ${Math.round(accuracyM)} m`;
  return `${formatCoordinate(lat)}, ${formatCoordinate(lon)} (mesurée le ${day} à ${clockOf(date)}${accuracy})`;
}
