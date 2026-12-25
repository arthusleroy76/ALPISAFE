/** Cadrage de la carte, tel que `MapCanvas` le signale. */
type Framing = { lng: number; lat: number; zoom: number };

const KM_PER_DEGREE = 111.32;
/** La zone cherchée est un carré de 10 km : un kilomètre de déplacement en change déjà le contenu. */
const MOVED_KM = 1;
const ZOOMED = 0.5;

/** Vrai quand la carte a assez bougé depuis la dernière recherche dans la zone pour en proposer une nouvelle. */
export function framingChanged(before: Framing, now: Framing): boolean {
  const dy = (now.lat - before.lat) * KM_PER_DEGREE;
  const dx = (now.lng - before.lng) * KM_PER_DEGREE * Math.cos((before.lat * Math.PI) / 180);
  return Math.hypot(dx, dy) >= MOVED_KM || Math.abs(now.zoom - before.zoom) >= ZOOMED;
}
