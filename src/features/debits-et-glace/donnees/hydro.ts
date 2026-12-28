import type { Country } from "@/features/debits-et-glace/logique/countries";
import type { VigilanceAnswer } from "@/features/debits-et-glace/logique/vigilance";
import { HYDRO_CLIENT_TIMEOUT_MS, relayPoint, type HydroAnswer } from "@/features/debits-et-glace/logique/hydro";
import type { Point } from "@/features/meteo-avalanches/meteo/logique/forecast";

type Options = { fetcher?: (path: string, init?: RequestInit) => Promise<Response> };

/**
 * Demande à un relais d'AlpiSafe ce qui est proche d'un point. Le point est arrondi à 0,01° (environ 1 km) dès l'appareil :
 * ni AlpiSafe ni la source ne reçoivent le point exact. `readable` : ce qu'une réponse doit porter pour être affichée.
 */
async function ask<T extends { status: string }>(path: string, point: Point, fetcher: NonNullable<Options["fetcher"]>, readable: (body: Record<string, unknown>) => boolean): Promise<T | { status: "failed" }> {
  const { lat, lng } = relayPoint(point);
  try {
    const response = await fetcher(`/api/hydro/${path}?lat=${lat}&lng=${lng}`, { credentials: "same-origin", signal: AbortSignal.timeout(HYDRO_CLIENT_TIMEOUT_MS) });
    const body = (await response.json()) as Record<string, unknown> | null;
    return response.ok && body && (body.status === "out" || readable(body)) ? (body as T) : { status: "failed" };
  } catch (error) {
    console.warn("Relais des cours d'eau impossible à interroger", error);
    return { status: "failed" };
  }
}

export const fetchHydro = (country: Country, point: Point, { fetcher = fetch }: Options = {}): Promise<HydroAnswer> =>
  ask<HydroAnswer>(country, point, fetcher, (body) => body.status === "none" || (body.status === "ok" && Array.isArray(body.stations)));

export const fetchVigilance = (point: Point, { fetcher = fetch }: Options = {}): Promise<VigilanceAnswer> =>
  // Sans date de bulletin, ni niveau ni « aucun tronçon » : la date dit si la réponse vaut encore.
  ask<VigilanceAnswer>("fr/vigilance", point, fetcher, (body) => typeof body.publishedAt === "number" && (body.status === "none" || (body.status === "ok" && Array.isArray(body.sections))));
