"use client";

import { useEffect, useReducer, useState, type RefObject } from "react";
import type { MapApi } from "@/features/carte/composants/MapCanvas";
import { initialTileHealth, tileHealthReducer } from "@/features/carte/logique/basemap";
import { switchMode, type Orientation, type ViewMode } from "@/features/carte/logique/view-mode";
import { providers } from "@/shared/providers";
import { useStoredValue } from "@/shared/stockage/browser-store";
import { parsePreferences } from "@/shared/stockage/preferences";

const FLAT: Orientation = { pitch: 0, bearing: 0 };

/**
 * Le choix 2D ou 3D d'une carte simple, gardé sur l'appareil, et la santé de son relief. Relief en panne : la
 * carte repasse à plat sans toucher au choix enregistré.
 */
export function useMapMode(api: RefObject<MapApi | null>) {
  const [prefs, setPrefs] = useStoredValue("alpisafe:carte", parsePreferences);
  const [terrain, send] = useReducer(tileHealthReducer, providers.terrain.enabled, initialTileHealth);
  const [last3d, setLast3d] = useState<Orientation | null>(null);
  const down = terrain.status !== "ok";
  const mode: ViewMode = down ? "2d" : prefs.mode;

  useEffect(() => {
    if (down && api.current && api.current.camera().pitch > 0) api.current.ease(FLAT);
  }, [api, down]);

  const choose = (next: ViewMode) => {
    const change = switchMode({ mode, last3d, terrainStatus: down ? "unavailable" : "ok" }, next, api.current?.camera() ?? FLAT);
    if (change.state.mode === mode) return;
    setLast3d(change.state.last3d);
    setPrefs({ ...prefs, mode: change.state.mode });
    api.current?.ease(change.camera);
  };

  return {
    mode,
    choose,
    /** Pourquoi la 3D est refusée, ou `null` quand elle est possible. */
    refused: down ? (providers.terrain.enabled ? ("down" as const) : ("off" as const)) : null,
    terrainDown: terrain.status === "unavailable",
    retry: () => send("retry"),
    onTile: (service: string, ok: boolean) => {
      if (service === "terrain") send(ok ? "tile-ok" : "tile-error");
    },
  };
}
