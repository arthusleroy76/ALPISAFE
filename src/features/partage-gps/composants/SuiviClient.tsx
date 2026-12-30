"use client";

import dynamic from "next/dynamic";
import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { useEffectiveTheme } from "@/ui/composants/ThemeToggle";
import type { MapApi, MapStatus, MapView } from "@/features/carte/composants/MapCanvas";
import { MapFrame } from "@/features/carte/composants/MapFrame";
import { useMapMode } from "@/features/carte/composants/useMapMode";
import { useNow } from "@/shared/hooks/useNow";
import { ALPS_VIEW } from "@/features/massifs/massifs";
import { ACTIVE_DIRECTION, getDirection } from "@/ui/styles/tokens";
import { copyableCoordinates, formatCoordinate, formatInstant } from "@/features/partage-gps/logique/coordinates";
import { latestSharedPoint, sharedAgeMs, sharedSegments, sharedViewNowMs, sharedViewState, shareTokenFromHash, SHARE_LIMITS, type SharedView } from "@/features/partage-gps/logique/share";
import { formatElapsed } from "@/shared/trace/format";
import { frSuivi } from "@/shared/i18n/fr-suivi";
import { fetchSharedView } from "@/features/partage-gps/donnees/live-share";
import { DEFAULT_LAYERS } from "@/features/carte/style/style";
import { providers } from "@/shared/providers";

const MapCanvas = dynamic(() => import("@/features/carte/composants/MapCanvas"), { ssr: false, loading: () => <p className="map-loading">Chargement de la carte…</p> });

const t = frSuivi.suivi;
const TERMINAL = ["ended", "expired", "revoked", "unknown"];

/** Le jeton vit dans le fragment (#) de l'adresse : le navigateur ne l'envoie à aucun serveur. */
const subscribeHash = (listener: () => void) => {
  window.addEventListener("hashchange", listener);
  return () => window.removeEventListener("hashchange", listener);
};
const readHash = () => window.location.hash;

const noop = () => {};

export function SuiviClient() {
  const hash = useSyncExternalStore(subscribeHash, readHash, () => "");
  const token = shareTokenFromHash(hash);
  const [received, setReceived] = useState<{ token: string; view: SharedView; fetchedAt: number } | null>(null);
  const [failedAt, setFailedAt] = useState<number | null>(null);
  const [copy, setCopy] = useState<"idle" | "done" | "failed">("idle");
  const now = useNow(15_000);
  const theme = useEffectiveTheme();
  const api = useRef<MapApi | null>(null);
  const relief = useMapMode(api);
  const threeD = relief.mode === "3d";
  const [mapStatus, setMapStatus] = useState<MapStatus | "loading">("loading");
  const [mapView, setMapView] = useState<MapView>({ lng: ALPS_VIEW.center[0], lat: ALPS_VIEW.center[1], zoom: ALPS_VIEW.zoom });
  const fitted = useRef(false);

  // Un changement de jeton (hashchange) ne laisse jamais voir la vue du lien précédent.
  const snapshot = received && received.token === token ? received : null;
  const view = snapshot?.view ?? null;
  const terminal = !!view && TERMINAL.includes(sharedViewState(view, 0));

  useEffect(() => {
    if (!token || terminal) return;
    let cancelled = false;
    const load = async () => {
      const result = await fetchSharedView(token);
      if (cancelled) return;
      if (result) {
        setReceived({ token, view: result, fetchedAt: Date.now() });
        setFailedAt(null);
      } else setFailedAt(Date.now());
    };
    void load();
    const timer = setInterval(() => void load(), SHARE_LIMITS.refreshMs);
    return () => {
      cancelled = true;
      clearInterval(timer);
    };
  }, [token, terminal]);

  const serverNow = view && snapshot ? sharedViewNowMs(view.serverNow, snapshot.fetchedAt, Math.max(now, snapshot.fetchedAt)) : 0;
  const state = view ? sharedViewState(view, serverNow) : null;
  const last = view ? latestSharedPoint(view.points) : null;
  const segments = useMemo(() => (view ? sharedSegments(view.points) : []), [view]);
  const showMap = !!view && !!last && (state === "active" || state === "stale" || state === "paused");

  const styleInput = useMemo(
    () => ({
      palette: getDirection(ACTIVE_DIRECTION)[theme], providers: relief.terrainDown ? { ...providers, terrain: { ...providers.terrain, enabled: false } } : providers, basemap: "topo-alpes" as const, terrain: threeD, layers: DEFAULT_LAYERS,
      segments: [], waypoints: [], variant: [], preview: [], live: { segments, position: last ? { lat: last.lat, lon: last.lon } : null },
    }),
    [theme, segments, last, threeD, relief.terrainDown],
  );

  const shared = (): [[number, number], [number, number]] | null => {
    if (!view || view.points.length === 0) return null;
    const lons = view.points.map((p) => p.lon);
    const lats = view.points.map((p) => p.lat);
    return [[Math.min(...lons), Math.min(...lats)], [Math.max(...lons), Math.max(...lats)]];
  };
  // Cadre la première vue sur tout ce qui est partagé, puis ne bouge plus : la personne garde la main sur la carte.
  const frame = () => {
    const bounds = shared();
    if (fitted.current || !api.current || !bounds) return;
    fitted.current = true;
    api.current.fit(bounds);
  };
  useEffect(frame);

  const reminder = <p className="notice suivi-reminder">{t.reminder}</p>;
  if (!token) return <><p className="notice notice-warn">{t.noToken}</p>{reminder}</>;
  if (!view || !state) return <><p role="status" className="hint">{failedAt ? frSuivi.partage.failure : t.loading}</p>{reminder}</>;

  const lost = failedAt !== null && !!snapshot;
  const lostClock = snapshot ? formatInstant(new Date(snapshot.fetchedAt).toISOString(), Math.max(now, snapshot.fetchedAt)) : "";
  const age = last ? sharedAgeMs(last, serverNow) : null;
  const ageText = age === null ? null : age < 60_000 ? t.ageNow : t.age(formatElapsed(age));
  const showPoint = !!last && !terminal;
  const copyPoint = async () => {
    if (!last) return;
    try {
      await navigator.clipboard.writeText(copyableCoordinates({ lat: last.lat, lon: last.lon, accuracyM: last.accuracyM, measuredAt: last.measuredAt }));
      setCopy("done");
    } catch {
      setCopy("failed");
    }
  };

  return (
    <div className="stack suivi">
      {/* Un seul message d'état, relu par les lecteurs d'écran seulement quand il change : l'âge qui vieillit est hors de cette zone. */}
      <div role="status" className="suivi-state" data-state={lost ? "lost" : state}>
        <p><strong>{lost ? t.lostTitle : t.states[state]}</strong></p>
        <p>{lost ? t.lostDetail(lostClock, t.states[state]) : t.details[state]}</p>
      </div>

      {showPoint && last && ageText && (
        <p className="suivi-age">
          <strong>{lost ? t.lastAgeKnown(ageText) : t.lastAge(ageText)}</strong>
          <span>{t.lastTimes(formatInstant(last.measuredAt, serverNow), formatInstant(last.receivedAt, serverNow))}</span>
        </p>
      )}

      {showPoint && last && (
        <section aria-labelledby="suivi-last" className="suivi-coords">
          <h2 id="suivi-last">{t.lastPosition}</h2>
          <dl>
            <div><dt>{t.latitude}</dt><dd>{formatCoordinate(last.lat)}</dd></div>
            <div><dt>{t.longitude}</dt><dd>{formatCoordinate(last.lon)}</dd></div>
            {last.accuracyM !== null && <div><dt>{t.accuracyLabel}</dt><dd>± {Math.round(last.accuracyM)} m</dd></div>}
            <div><dt>{t.measuredLabel}</dt><dd>{formatInstant(last.measuredAt, serverNow)}</dd></div>
          </dl>
          <button type="button" className="button" onClick={() => void copyPoint()}>{t.copy}</button>
          {copy !== "idle" && <p role="status" className="hint">{copy === "done" ? t.copied : t.copyFailed}</p>}
        </section>
      )}

      {reminder}

      {showMap && (
        <MapFrame
          className="suivi-cadre"
          options={{
            api, ready: mapStatus === "ready", view: mapView, mode: relief.mode, onMode: relief.choose, refused: relief.refused,
            home: () => {
              const bounds = shared();
              return bounds ? { bounds } : ALPS_VIEW;
            },
          }}
        >
        <div className="suivi-map" role="region" aria-label={t.mapLabel}>
          <MapCanvas
            styleInput={styleInput} initialView={ALPS_VIEW} rotation={threeD} cursor={null} place={null} weatherPoint={null} huts={[]} onHut={noop}
            onApi={(next) => { api.current = next; if (next) frame(); }} onStatus={setMapStatus} onView={setMapView} onTile={relief.onTile} onDataError={noop} onOverlayError={noop} onWeatherError={noop}
            onTrackPoint={noop} drawing={false} onPick={noop} cooperativeGestures
          />
        </div>
        </MapFrame>
      )}

      {(view.livetrack || view.mapshare) && (
        <section aria-labelledby="suivi-garmin">
          <h2 id="suivi-garmin">{t.garminTitle}</h2>
          <p className="hint">{t.garminHint}</p>
          <ul className="suivi-links">
            {view.livetrack && <li><a href={view.livetrack} target="_blank" rel="noopener noreferrer">{t.livetrack}</a></li>}
            {view.mapshare && <li><a href={view.mapshare} target="_blank" rel="noopener noreferrer">{t.mapshare}</a></li>}
          </ul>
        </section>
      )}
      {!terminal && <p className="hint">{t.refresh}</p>}
    </div>
  );
}
