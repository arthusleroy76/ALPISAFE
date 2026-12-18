"use client";

import dynamic from "next/dynamic";
import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { useEffectiveTheme } from "@/components/ThemeToggle";
import type { MapApi } from "@/components/map/MapCanvas";
import { useNow } from "@/components/map/useNow";
import { ALPS_VIEW } from "@/content/massifs";
import { ACTIVE_DIRECTION, getDirection } from "@/design/tokens";
import { latestSharedPoint, sharedAgeMs, sharedSegments, sharedViewNowMs, sharedViewState, shareTokenFromHash, SHARE_LIMITS, type SharedView } from "@/domain/sharing/share";
import { formatElapsed } from "@/domain/track/format";
import { fr } from "@/i18n/fr";
import { fetchSharedView } from "@/lib/live-share";
import { DEFAULT_LAYERS } from "@/map/style";
import { providers } from "@/providers";

const MapCanvas = dynamic(() => import("@/components/map/MapCanvas"), { ssr: false, loading: () => <p className="map-loading">Chargement de la carte…</p> });

const t = fr.suivi;
const TERMINAL = ["ended", "expired", "revoked", "unknown"];

/** Le jeton vit dans le fragment (#) de l'adresse : le navigateur ne l'envoie à aucun serveur. */
const subscribeHash = (listener: () => void) => {
  window.addEventListener("hashchange", listener);
  return () => window.removeEventListener("hashchange", listener);
};
const readHash = () => window.location.hash;

const clock = (iso: string) => new Date(iso).toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" });
const noop = () => {};

export function SuiviClient() {
  const hash = useSyncExternalStore(subscribeHash, readHash, () => "");
  const token = shareTokenFromHash(hash);
  const [received, setReceived] = useState<{ token: string; view: SharedView; fetchedAt: number } | null>(null);
  const [failedAt, setFailedAt] = useState<number | null>(null);
  const now = useNow(15_000);
  const theme = useEffectiveTheme();
  const api = useRef<MapApi | null>(null);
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
      palette: getDirection(ACTIVE_DIRECTION)[theme], providers, basemap: "topo-alpes" as const, terrain: false, layers: DEFAULT_LAYERS,
      segments: [], waypoints: [], variant: [], preview: [], live: { segments, position: last ? { lat: last.lat, lon: last.lon } : null },
    }),
    [theme, segments, last],
  );

  // Cadre la première vue sur tout ce qui est partagé, puis ne bouge plus : la personne garde la main sur la carte.
  const frame = () => {
    if (fitted.current || !api.current || !view || view.points.length === 0) return;
    fitted.current = true;
    const lons = view.points.map((p) => p.lon);
    const lats = view.points.map((p) => p.lat);
    api.current.fit([[Math.min(...lons), Math.min(...lats)], [Math.max(...lons), Math.max(...lats)]]);
  };
  useEffect(frame);

  if (!token) return <p className="notice notice-warn">{t.noToken}</p>;
  if (!view || !state) return <p role="status" className="hint">{failedAt ? fr.partage.failure : t.loading}</p>;

  const age = last ? sharedAgeMs(last, serverNow) : null;
  return (
    <div className="stack suivi">
      <p role="status" className="suivi-state" data-state={state}>
        <strong>{t.states[state]}</strong> {t.details[state]}
      </p>
      {failedAt && snapshot && <p className="notice notice-warn">{t.connectionLost(clock(new Date(snapshot.fetchedAt).toISOString()))}</p>}

      {showMap && (
        <div className="suivi-map" role="region" aria-label={t.mapLabel}>
          <MapCanvas
            styleInput={styleInput} initialView={ALPS_VIEW} rotation={false} cursor={null} place={null} weatherPoint={null} huts={[]} onHut={noop}
            onApi={(next) => { api.current = next; if (next) frame(); }} onStatus={noop} onView={noop} onTile={noop} onDataError={noop} onSlopesError={noop} onWeatherError={noop}
            onTrackPoint={noop} drawing={false} onPick={noop}
          />
        </div>
      )}

      {last && state !== "ended" && (
        <section aria-labelledby="suivi-last">
          <h2 id="suivi-last">{t.lastPosition}</h2>
          <p>
            {t.measuredAt(clock(last.measuredAt))}, {t.receivedAt(clock(last.receivedAt))}
            {age !== null && ` · ${age < 60_000 ? t.ageNow : t.age(formatElapsed(age))}`}
            {last.accuracyM !== null && ` · ${t.accuracy(last.accuracyM)}`}
          </p>
        </section>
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
