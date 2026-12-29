"use client";

import { useEffect, useState } from "react";
import { inventoriesForTrack, parseGlacierData, parseSouthTyrolData, type GlacierData, type InventoryId } from "@/features/climat-glaciers/glacier-changes";
import type { ParsedGpx } from "@/shared/gpx/types";

/** Date du jour sur l'appareil. */
export const today = () => {
  const now = new Date();
  return new Date(now.getTime() - now.getTimezoneOffset() * 60_000).toISOString().slice(0, 10);
};

const getJson = async (file: string) => {
  const response = await fetch(`/data/climat/${file}`, { signal: AbortSignal.timeout(20_000) });
  // Une page d'erreur n'est pas des contours vides.
  if (!response.ok) throw new Error(`Contours ${file} : ${response.status}`);
  return response.json();
};

export const READERS: Record<InventoryId, () => Promise<GlacierData>> = {
  suisse: async () => {
    const [oldGlaciers, newGlaciers, fronts] = await Promise.all(["suisse-1973.geojson", "suisse-2023.geojson", "suisse-fronts.json"].map(getJson));
    return parseGlacierData(oldGlaciers, newGlaciers, fronts);
  },
  "haut-adige": async () => {
    const [oldGlaciers, newGlaciers] = await Promise.all(["haut-adige-1997.geojson", "haut-adige-2017.geojson"].map(getJson));
    return parseSouthTyrolData(oldGlaciers, newGlaciers);
  },
};

/** Les contours, lus une seule fois par inventaire, et seulement si la trace entre dans son rectangle : rien n'est demandé sinon. */
export function useGlaciers(gpx: ParsedGpx | null): { glaciers: GlacierData[] | null; loading: boolean } {
  const [glaciers, setGlaciers] = useState<GlacierData[]>([]);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    if (!gpx) return;
    let cancelled = false;
    void (async () => {
      try {
        const read = await Promise.all(inventoriesForTrack(gpx).map(({ id }) => READERS[id]()));
        if (!cancelled && read.length) setGlaciers((kept) => [...kept.filter((data) => !read.some((fresh) => fresh.inventory.id === data.inventory.id)), ...read]);
      } catch {
        // Les contours restent absents : la fiche et le Briefing le disent eux-mêmes, sans rien inventer.
        if (!cancelled) setFailed(true);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [gpx]);
  const loading = !!gpx && !failed && inventoriesForTrack(gpx).some(({ id }) => !glaciers.some((data) => data.inventory.id === id));
  return { glaciers: glaciers.length ? glaciers : null, loading };
}
