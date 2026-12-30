export type ViewMode = "2d" | "3d";
export type Orientation = { pitch: number; bearing: number };
export type TerrainStatus = "ok" | "unavailable";
export type ViewState = { mode: ViewMode; last3d: Orientation | null; terrainStatus: TerrainStatus };
/** Nouvel état, caméra à appliquer et activation du relief. Centre, zoom et couches ne changent pas. */
export type ViewChange = { state: ViewState; camera: Orientation; terrain: boolean };

export const DEFAULT_3D_PITCH = 62;
/** Inclinaison d'une carte reconstruite : sans relief elle reste à plat, même si la 3D en avait gardé une. */
export const startPitch = (terrain: boolean, kept: number | undefined) => (terrain ? (kept ?? DEFAULT_3D_PITCH) : 0);
const FLAT: Orientation = { pitch: 0, bearing: 0 };

export function initialViewState(): ViewState {
  return { mode: "2d", last3d: null, terrainStatus: "ok" };
}

export function switchMode(state: ViewState, target: ViewMode, camera: Orientation): ViewChange {
  if (target === state.mode || (target === "3d" && state.terrainStatus === "unavailable")) {
    return { state, camera, terrain: state.mode === "3d" };
  }
  if (target === "3d") {
    const next = state.last3d ?? { pitch: DEFAULT_3D_PITCH, bearing: camera.bearing };
    return { state: { ...state, mode: "3d" }, camera: next, terrain: true };
  }
  return { state: { ...state, mode: "2d", last3d: { ...camera } }, camera: FLAT, terrain: false };
}

export function setTerrainStatus(state: ViewState, status: TerrainStatus, camera: Orientation = FLAT): ViewChange {
  if (status === "unavailable" && state.mode === "3d") {
    const flat = switchMode(state, "2d", camera);
    return { ...flat, state: { ...flat.state, terrainStatus: status } };
  }
  return { state: { ...state, terrainStatus: status }, camera, terrain: state.mode === "3d" };
}
