export type BasemapId = "ign" | "topo-alpes" | "photo";
export type IgnStatus = "ok" | "unavailable" | "disabled";
export type FallbackReason = "outside-coverage" | "unavailable" | "disabled";
export type TileHealth = { status: IgnStatus; consecutiveErrors: number };

/** Échecs de tuiles consécutifs avant de considérer un service (IGN ou relief) comme injoignable. */
export const MAX_CONSECUTIVE_TILE_ERRORS = 4;

type Ring = ReadonlyArray<readonly [number, number]>;

/**
 * Contour très simplifié de la France métropolitaine (longitude, latitude), précis à quelques kilomètres
 * le long de la frontière alpine. Il sert uniquement à choisir le fond affiché, pas à situer une frontière.
 */
const FRANCE_MAINLAND: Ring = [
  // Frontière alpine, du Léman à la Méditerranée
  [6.80, 46.39], [6.84, 46.28], [6.80, 46.20], [6.87, 46.12], [6.94, 46.06], [7.04, 45.92], [6.99, 45.87],
  [6.87, 45.835], [6.80, 45.74], [6.885, 45.68], [6.99, 45.62], [7.00, 45.52], [7.12, 45.45], [7.14, 45.40],
  [7.13, 45.32], [7.075, 45.21], [6.95, 45.21], [6.86, 45.13], [6.66, 45.11], [6.74, 45.02], [6.75, 44.91],
  [6.93, 44.85], [7.00, 44.78], [7.06, 44.69], [6.97, 44.62], [6.88, 44.52], [6.89, 44.42], [6.93, 44.35],
  [7.01, 44.24], [7.20, 44.16], [7.41, 44.12], [7.66, 44.17], [7.70, 44.08], [7.57, 43.99], [7.53, 43.78],
  // Côte méditerranéenne puis Pyrénées
  [7.42, 43.70], [7.00, 43.48], [6.65, 43.12], [6.10, 43.00], [5.30, 43.18], [4.60, 43.35], [4.00, 43.45],
  [3.40, 43.18], [3.20, 42.43], [2.00, 42.33], [0.70, 42.66], [-0.30, 42.80], [-1.45, 43.05], [-1.80, 43.35],
  // Atlantique et Manche
  [-1.50, 43.80], [-1.30, 45.60], [-2.30, 46.80], [-4.80, 47.80], [-5.20, 48.50], [-3.50, 48.90], [-1.90, 48.70],
  [-2.00, 49.75], [-1.10, 49.40], [0.10, 49.75], [1.55, 50.20], [1.55, 50.95], [2.55, 51.10],
  // Frontières nord et est, puis Jura jusqu'au Léman
  [4.20, 50.30], [4.85, 50.17], [5.80, 49.55], [6.40, 49.47], [7.60, 49.05], [8.23, 48.97], [7.60, 48.00],
  [7.59, 47.58], [7.00, 47.45], [6.85, 47.10], [6.45, 46.75], [6.07, 46.42], [6.06, 46.28], [5.96, 46.20],
  [5.97, 46.13], [6.13, 46.14], [6.31, 46.24], [6.24, 46.32], [6.33, 46.40], [6.60, 46.45],
];

const CORSICA: Ring = [[8.50, 42.60], [9.30, 43.05], [9.60, 42.60], [9.55, 42.00], [9.25, 41.35], [8.75, 41.45], [8.50, 41.95]];

function inRing(lon: number, lat: number, ring: Ring): boolean {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i, i += 1) {
    const [xi, yi] = ring[i];
    const [xj, yj] = ring[j];
    if (yi > lat !== yj > lat && lon < ((xj - xi) * (lat - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}

export function isInIgnCoverage(lon: number, lat: number): boolean {
  return inRing(lon, lat, FRANCE_MAINLAND) || inRing(lon, lat, CORSICA);
}

export function resolveBasemap({ preference, center, ignStatus, photoStatus = "ok" }: {
  preference: BasemapId;
  center: { lng: number; lat: number };
  ignStatus: IgnStatus;
  /** La photo aérienne a sa santé à part : sa panne ne met pas le Plan IGN en cause. */
  photoStatus?: IgnStatus;
}): { active: BasemapId; reason: FallbackReason | null } {
  if (preference === "topo-alpes") return { active: preference, reason: null };
  const status = preference === "photo" ? photoStatus : ignStatus;
  if (status !== "ok") return { active: "topo-alpes", reason: status };
  if (!isInIgnCoverage(center.lng, center.lat)) return { active: "topo-alpes", reason: "outside-coverage" };
  return { active: preference, reason: null };
}

export function initialTileHealth(enabled: boolean): TileHealth {
  return { status: enabled ? "ok" : "disabled", consecutiveErrors: 0 };
}

export function tileHealthReducer(state: TileHealth, event: "tile-ok" | "tile-error" | "retry"): TileHealth {
  if (state.status === "disabled") return state;
  if (event === "retry") return initialTileHealth(true);
  // Un service déclaré injoignable le reste jusqu'au nouvel essai : sinon le fond clignote sur un réseau instable.
  if (state.status === "unavailable") return state;
  if (event === "tile-ok") {
    return state.status === "ok" && state.consecutiveErrors === 0 ? state : { status: "ok", consecutiveErrors: 0 };
  }
  const consecutiveErrors = state.consecutiveErrors + 1;
  return { status: consecutiveErrors >= MAX_CONSECUTIVE_TILE_ERRORS ? "unavailable" : state.status, consecutiveErrors };
}
