"use client";

import { More } from "@/components/ui/More";
import type { ReactNode } from "react";
import { Icon } from "@/components/ui/Icon";
import type { ParsedGpx, RouteOrigin } from "@/domain/gpx/types";
import { isOld, ROUTES_WARNING, sourceDay } from "@/domain/routes/routes";
import { formatDistance, formatElevation } from "@/domain/track/format";
import type { ProfileSample } from "@/domain/track/profile";
import type { TrackStats } from "@/domain/track/stats";
import { fr } from "@/i18n/fr";
import { ElevationProfile } from "./ElevationProfile";

const t = fr.routes;

/**
 * D'où vient un tracé d'itinéraire en ligne : l'avertissement, toujours là et jamais refermable,
 * la date de la source, ce qui manque au tracé, puis l'attribution et la page d'origine.
 */
export function RouteOriginNotice({ origin }: { origin: RouteOrigin }) {
  const thisYear = new Date().getFullYear();
  const modified = sourceDay(origin.modified);
  return (
    <div className="stack" role="group" aria-label={t.originTitle}>
      <p className="notice notice-warn">{ROUTES_WARNING}</p>
      <p className="hint">
        {modified ? t.modified[origin.source](modified) : t.noDate}
        {isOld(origin.modified, thisYear) && <> <strong className="pill">{t.old}</strong></>}
      </p>
      {origin.cut && <p className="notice">{t.cut}</p>}
      {origin.gaps && <p className="notice">{t.gaps}</p>}
      <ul className="route-links">
        <li><a href={origin.source === "c2c" ? origin.licence.attributionUrl : origin.pageUrl} target="_blank" rel="noopener">{t.attribution[origin.source]}</a></li>
        <li><a href={origin.pageUrl} target="_blank" rel="noopener">{t.page[origin.source]}</a></li>
      </ul>
    </div>
  );
}

export type LoadedTrack = { gpx: ParsedGpx; samples: ProfileSample[]; stats: TrackStats; fileName: string; demo: boolean; text: string };

type Props = {
  track: LoadedTrack | null;
  error: string | null;
  busy: boolean;
  cursor: number | null;
  onCursor: (index: number | null) => void;
  onFile: (file: File) => void;
  onDemo: () => void;
  onRecenter: () => void;
  onPrepare: () => void;
  onRemove: () => void;
  onDraw: () => void;
  /** Présent quand la trace affichée a été dessinée ici et peut être reprise. */
  onResume?: () => void;
  /** Présent quand un tracé fait ici peut recevoir les altitudes du relief. */
  onElevate?: () => void;
  elevating?: boolean;
  /** Message d'échec de la lecture du relief. */
  elevateError?: string | null;
  /** Les altitudes viennent du modèle de relief, pas du fichier. */
  elevated?: boolean;
  /** Altitudes lues sur le relief au chargement d'un itinéraire en ligne : seule la pastille le dit. */
  reliefAltitudes?: boolean;
  /** Section des itinéraires en ligne : entre l'import et le tracé à la main, ou sous la trace ouverte. */
  routes?: ReactNode;
};

export function GpxPanel({ track, error, busy, cursor, onCursor, onFile, onDemo, onRecenter, onPrepare, onRemove, onDraw, onResume, onElevate, elevating, elevateError, elevated, reliefAltitudes, routes }: Props) {
  const picker = (label: string, primary: boolean) => (
    <label className={primary ? "button button-primary" : "button"}>
      <Icon name="upload" />
      <span>{busy ? "Lecture…" : label}</span>
      <input
        type="file" accept=".gpx,application/gpx+xml" className="sr-only" disabled={busy}
        onChange={(event) => {
          const file = event.target.files?.[0];
          if (file) onFile(file);
          event.target.value = "";
        }}
      />
    </label>
  );

  return (
    <div className="stack">
      {error && <p role="alert" className="notice notice-warn">{error}</p>}
      {!track && (
        <>
          <div className="dropzone">
            {picker("Importer une trace GPX", true)}
            <p className="hint">ou dépose le fichier sur la page</p>
          </div>
          {routes}
          <button type="button" className="button" onClick={onDraw}>Tracer à la main</button>
          <button type="button" className="button" onClick={onDemo} disabled={busy}>Essayer avec une trace fictive</button>
          <p className="hint">{fr.privacy}</p>
          <More label="Ce qui part, et ce qui reste">{fr.privacyMore}</More>
        </>
      )}
      {track && (
        <>
          <header>
            <h2 className="track-name">{track.gpx.name}</h2>
            <p className="hint">{track.fileName}</p>
          </header>
          {track.demo ? <p className="notice notice-warn">{fr.demoNotice}</p> : <p role="status" className="notice">{elevated ? fr.draw.elevated : onResume ? fr.draw.done : fr.imported}</p>}
          {track.gpx.origin && <RouteOriginNotice origin={track.gpx.origin} />}
          {onResume && <button type="button" className="button" onClick={onResume}>Reprendre ce tracé</button>}
          {onElevate && (
            <>
              {elevateError && <p role="alert" className="notice notice-warn">{elevateError}</p>}
              <button type="button" className="button" onClick={onElevate} disabled={elevating}>{elevating ? fr.draw.elevating : fr.draw.elevate}</button>
              <p className="hint">{fr.draw.elevateHint}</p>
            </>
          )}
          <dl className="stats">
            <div><dt>Distance <small className="pill">calculée</small></dt><dd data-testid="stat-distance">{formatDistance(track.stats.distanceM)}</dd></div>
            <div><dt>Montée <small className="pill">calculée</small></dt><dd data-testid="stat-ascent">{track.stats.ascentM === null ? "Inconnue" : `+ ${formatElevation(track.stats.ascentM)}`}</dd></div>
            <div><dt>Descente <small className="pill">calculée</small></dt><dd data-testid="stat-descent">{track.stats.descentM === null ? "Inconnue" : `− ${formatElevation(track.stats.descentM)}`}</dd></div>
            <div className="stats-wide"><dt>Altitudes <small className="pill">{elevated || reliefAltitudes ? "du relief" : "du fichier"}</small></dt><dd>{track.stats.minEleM === null ? "Absentes" : `${formatElevation(track.stats.minEleM)} à ${formatElevation(track.stats.maxEleM)}`}</dd></div>
          </dl>
          <p className="hint">
            {track.stats.pointCount.toLocaleString("fr-FR")} points, {track.stats.segmentCount} segment{track.stats.segmentCount > 1 ? "s" : ""}. Dénivelé compté à partir de {track.stats.ascentThresholdM} m de variation.
          </p>
          {track.gpx.warnings.length > 0 && (
            <ul className="warnings" aria-label="À savoir sur ce fichier">
              {track.gpx.warnings.map((warning) => (
                <li key={warning.code}>{fr.gpxWarnings[warning.code]}{warning.count ? ` (${warning.count})` : ""}</li>
              ))}
            </ul>
          )}
          {track.stats.elevation !== "absent" && <ElevationProfile samples={track.samples} cursor={cursor} onCursor={onCursor} relief={elevated || reliefAltitudes} />}
          <button type="button" className="button button-primary" onClick={onPrepare}><span>Préparer la sortie</span><Icon name="arrow" /></button>
          <div className="row">
            <button type="button" className="button" onClick={onRecenter}><Icon name="target" /><span>Recentrer sur la trace</span></button>
            {picker("Autre fichier", false)}
            <button type="button" className="button" onClick={onDraw}>Tracer à la main</button>
            <button type="button" className="button button-quiet" onClick={onRemove}>Retirer la trace</button>
          </div>
          {routes}
        </>
      )}
    </div>
  );
}
