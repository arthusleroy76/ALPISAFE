import { HYDRO_CLIENT_TIMEOUT_MS, relayPoint, type HydroAnswer } from "@/features/debits-et-glace/logique/hydro";
import type { Point } from "@/features/meteo-avalanches/meteo/logique/forecast";

type Options = { fetcher?: (path: string, init?: RequestInit) => Promise<Response> };

/**
 * Demande au relais d'AlpiSafe les stations proches d'un point. Le point est arrondi à 0,01° (environ 1 km) dès l'appareil :
 * ni AlpiSafe ni Hub'Eau ne reçoivent le point exact.
 */
export async function fetchHydro(point: Point, options: Options = {}): Promise<HydroAnswer> {
  const { fetcher = fetch } = options;
  const { lat, lng } = relayPoint(point);
  try {
    const response = await fetcher(`/api/hydro/fr?lat=${lat}&lng=${lng}`, { credentials: "same-origin", signal: AbortSignal.timeout(HYDRO_CLIENT_TIMEOUT_MS) });
    const body = (await response.json()) as Partial<HydroAnswer> | null;
    if (!response.ok || !body) return { status: "failed" };
    if (body.status === "out" || body.status === "none") return body as HydroAnswer;
    if (body.status === "ok" && Array.isArray(body.stations)) return body as HydroAnswer;
    return { status: "failed" };
  } catch (error) {
    console.warn("Stations hydrométriques impossibles à demander", error);
    return { status: "failed" };
  }
}
