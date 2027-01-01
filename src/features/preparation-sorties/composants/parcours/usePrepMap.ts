"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useEffectiveTheme } from "@/ui/composants/ThemeToggle";
import type { MapApi, MapStatus, MapView } from "@/features/carte/composants/MapCanvas";
import { CARTE_VIEW } from "@/features/massifs/massifs";
import { releve } from "@/ui/styles/tokens";
import { useMapMode } from "@/features/carte/composants/useMapMode";
import { resolveBasemap } from "@/features/carte/logique/basemap";
import type { MapHome } from "@/features/carte/logique/camera";
import type { SavedOuting } from "@/features/preparation-sorties/logique/sortie/saved";
import { placeKey, trackStamp } from "@/features/preparation-sorties/logique/parcours/prep";
import { trackBounds, type Bounds } from "@/shared/trace/stats";
import type { LngLat } from "@/features/domaines-skiables/logique/areas";
import { dropReliefBlock } from "@/shared/gpx/relief-block";
import type { TrackSegment } from "@/shared/gpx/types";
import { useStoredValue } from "@/shared/stockage/browser-store";
import { parsePreferences } from "@/shared/stockage/preferences";
import { DEFAULT_LAYERS } from "@/features/carte/style/style";
import { providers } from "@/shared/providers";
import { useParcours } from "./PrepContext";
import { useTrackRead } from "./useTrack";

const NONE: never[] = [];

/** Repère posé à la demande (parking, arrêt), à côté de celui du lieu. */
export type MapMark = { lat: number; lng: number; name: string; zoom?: number };

/** Le cadrage que la personne a laissé, partagé par la grande carte et les petites. `key` : le lieu et la trace cadrés. */
export type Camera = MapView & { key: string };

/**
 * Ce que toutes les cartes du parcours ont en commun : la trace jointe, le fond, et le même cadrage d'une page à
 * l'autre. Le site ne recadre que quand le lieu ou la trace changent, ou quand la personne demande à voir un repère.
 * `left` : ce qu'un bandeau couvre à gauche. `frame` : une emprise que la personne demande à voir.
 */
export function usePrepMap(outing: SavedOuting | null, left = 0, mark: MapMark | null = null, pistes: LngLat[][] = NONE, frame: Bounds | null = null, cut?: (segments: TrackSegment[]) => LngLat[][]) {
  const { cameraRef } = useParcours();
  const theme = useEffectiveTheme();
  const [prefs] = useStoredValue("alpisafe:carte", parsePreferences);
  const place = outing?.prep?.place ?? null;
  const main = outing?.main ?? null;
  const { track, failed } = useTrackRead(main?.text ?? null);
  // La variante se dessine à côté, sans compter dans le cadrage.
  const variant = useTrackRead(main ? outing!.variant?.text ?? null : null).track?.segments ?? NONE;
  // Deux fichiers peuvent porter le même nom ; des altitudes ajoutées ne changent pas la trace à cadrer.
  const printed = main ? trackStamp(dropReliefBlock(main.text)) : "";
  const key = place ? `${placeKey(place)}|${printed}` : "";
  const [status, setStatus] = useState<MapStatus | "loading">("loading");
  const api = useRef<MapApi | null>(null);
  const relief = useMapMode(api);
  const threeD = relief.mode === "3d";
  const framed = useRef("");
  const lat = place?.lat;
  const lng = place?.lng;
  const zoom = place?.zoom;

  /** Lu par la carte au moment où elle se construit, y compris quand Next réaffiche une page gardée. */
  const initialView = useMemo(() => {
    const kept = () => (cameraRef.current?.key === key ? cameraRef.current : null);
    return {
      get center(): [number, number] {
        const saved = kept();
        if (saved) framed.current = key;
        return saved ? [saved.lng, saved.lat] : lat === undefined || lng === undefined ? CARTE_VIEW.center : [lng, lat];
      },
      get zoom() {
        return kept()?.zoom ?? zoom ?? CARTE_VIEW.zoom;
      },
      get bearing() {
        return kept()?.bearing;
      },
      get pitch() {
        return kept()?.pitch;
      },
    };
  }, [cameraRef, key, lat, lng, zoom]);

  const [view, setView] = useState<MapView>(() => ({ lng: lng ?? CARTE_VIEW.center[0], lat: lat ?? CARTE_VIEW.center[1], zoom: zoom ?? CARTE_VIEW.zoom }));
  /** Un déplacement demandé par le site est en cours. */
  const flying = useRef(false);
  const onView = (next: MapView) => {
    setView(next);
    // Le style lu pendant un déplacement annonce une vue de passage : elle ne se garde pas.
    if (api.current?.moving()) return;
    if (api.current) flying.current = false;
    if (framed.current === key) cameraRef.current = { ...next, key };
  };

  useEffect(() => {
    if (status !== "ready") return;
    api.current?.pad({ top: 0, right: 0, bottom: 0, left });
    // Une trace pas encore lue : on attend son emprise plutôt que de cadrer deux fois.
    if (framed.current === key || (main && !track) || lat === undefined || lng === undefined) return;
    framed.current = key;
    const bounds = track && trackBounds(track.segments);
    if (bounds) api.current?.fit(bounds);
    else api.current?.flyTo([lng, lat], zoom!);
    flying.current = !!api.current?.moving();
  }, [status, key, main, track, lat, lng, zoom, left]);

  // Après le cadrage, pour qu'une carte à peine ouverte finisse sur le repère demandé. Une seule fois par repère :
  // Next relance les effets d'une page gardée, et la vue déplacée à la main doit rester.
  const shownMark = useRef<MapMark | null>(null);
  useEffect(() => {
    if (status !== "ready" || !mark || shownMark.current === mark || (main && !track && !failed)) return;
    shownMark.current = mark;
    api.current?.flyTo([mark.lng, mark.lat], mark.zoom ?? 15);
    flying.current = !!api.current?.moving();
  }, [status, mark, main, track, failed]);

  const shownFrame = useRef<Bounds | null>(null);
  useEffect(() => {
    if (status !== "ready" || !frame || shownFrame.current === frame || (main && !track && !failed)) return;
    shownFrame.current = frame;
    api.current?.fit(frame);
    flying.current = !!api.current?.moving();
  }, [status, frame, main, track, failed]);

  const onApi = useCallback((next: MapApi | null) => {
    api.current = next;
    // Étape quittée en plein déplacement : la vue de passage n'est pas gardée, et le cadrage demandé reprend au retour.
    if (!next && flying.current) {
      framed.current = "";
      shownMark.current = null;
      shownFrame.current = null;
    }
    flying.current = false;
  }, []);

  // `undefined` : rien à montrer, ou trace pas encore lue.
  const bulletinMatch = useMemo(() => (track ? cut?.(track.segments) : undefined), [track, cut]);
  const basemap = resolveBasemap({ preference: prefs.basemap, center: view, ignStatus: providers.ign.enabled ? "ok" : "disabled" }).active;
  const segments = track?.segments ?? NONE;
  const waypoints = track?.waypoints ?? NONE;
  const styleInput = useMemo(
    () => ({
      palette: releve[theme],
      // Relief en panne : la carte repasse à plat, mais le fournisseur reste, pour que les pentes le disent et le redemandent.
      providers, basemap, terrain: threeD, layers: DEFAULT_LAYERS, segments, waypoints, variant, preview: NONE, pistes, bulletinMatch,
    }),
    [theme, basemap, segments, waypoints, variant, threeD, pistes, bulletinMatch],
  );
  const marked = useMemo(() => (place ? { lng: place.lng, lat: place.lat, name: place.name } : null), [place]);

  /** La trace jointe, sinon le lieu de la sortie. */
  const home = (): MapHome => {
    const bounds = track && trackBounds(track.segments);
    if (bounds) return { bounds };
    return lat === undefined || lng === undefined ? CARTE_VIEW : { center: [lng, lat], zoom: zoom! };
  };

  return { api, onApi, status, setStatus, view, onView, initialView, styleInput, marked, home, relief };
}
