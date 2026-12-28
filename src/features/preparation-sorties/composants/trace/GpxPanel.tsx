"use client";

import { trackOrderNotice } from "@/features/itineraires/logique/warning";
import { deferred } from "@/ui/composants/deferred";
import { Fold } from "@/ui/composants/Fold";
import { More } from "@/ui/composants/More";
import { useState, type ReactNode } from "react";
import { Icon } from "@/ui/composants/Icon";
import type { ParsedGpx, RouteOrigin } from "@/shared/gpx/types";
import { isOld, routeWarning, sourceDay, isDatedLayer, modifiedLabel } from "@/features/itineraires/logique/routes";
import { formatDistance, formatElevation } from "@/shared/trace/format";
import type { ProfileSample } from "@/shared/trace/profile";
import type { TrackStats } from "@/shared/trace/stats";
import { fr } from "@/shared/i18n/fr";
import { frAtelier } from "@/shared/i18n/fr-atelier";
import { frAvalanche } from "@/shared/i18n/fr-avalanche";
import { frExplorateur } from "@/shared/i18n/fr-explorateur";
import { ElevationProfile } from "./ElevationProfile";

const t = fr.routes;
const t2 = frExplorateur.traceStart;
const reliefBlock = deferred(() => import("./ReliefCompare"));

/**
 * D'où vient un tracé d'itinéraire en ligne : l'avertissement, toujours là et jamais refermable,
 * la date de la source, ce qui manque au tracé, puis l'attribution et la page d'origine.
 */
export function RouteOriginNotice({ origin }: { origin: RouteOrigin }) {
  const thisYear = new Date().getFullYear();
  const modified = sourceDay(origin.modified);
  return (
    <div className="stack" role="group" aria-label={t.originTitle}>
      <p className="notice notice-warn">{routeWarning(origin.source)}</p>
      <p className="hint">
        {modified ? modifiedLabel(origin.source, origin.id, modified) : t.noDate}
        {isOld(origin.modified, thisYear) && <> (<strong className="pill">{t.old}</strong>)</>}
        {modified && isDatedLayer(origin.source) && <>. {t.notSurvey}</>}
      </p>
      {origin.cut && <p className="notice">{t.cut}</p>}
      {origin.gaps && <p className="notice">{t.gaps}</p>}
      {trackOrderNotice(origin.source, origin.unordered) && <p className="notice">{trackOrderNotice(origin.source, origin.unordered)}</p>}
      <ul className="route-links">
        <li><a href={origin.source === "c2c" ? origin.licence.attributionUrl : origin.pageUrl} target="_blank" rel="noopener">{origin.source === "off" ? origin.licence.name : t.attribution[origin.source]}</a></li>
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
  onRecenter: () => void;
  onPrepare: () => void;
  /** Étape suivante du parcours quand la météo est branchée : « Voir les conditions » devient l'action principale. */
  onConditions?: () => void;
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
  /** Reçoit le GPX avec les altitudes choisies après comparaison ; absent sans relief. */
  onAltitudes?: (text: string) => void;
  /** GPX de la variante : il compte dans la taille de la sortie. */
  variantText?: string;
  /** Section des itinéraires en ligne, dans « Changer » avec une trace. */
  routes?: ReactNode;
  /** Croisement avec le bulletin d'avalanche, chargé à la demande. */
  bulletin?: ReactNode;
  /** Lignes dépliées du panneau, et leur bascule. */
  isOpen: (key: string) => boolean;
  onToggle: (key: string) => void;
};

export function GpxPanel({ track, error, busy, cursor, onCursor, onFile, onRecenter, onPrepare, onConditions, onRemove, onDraw, onResume, onElevate, elevating, elevateError, elevated, reliefAltitudes, onAltitudes, variantText, routes, bulletin, isOpen, onToggle }: Props) {
  // La comparaison reste ouverte quand on change d'altitudes, pas quand on change de tracé.
  const traceKey = track && `${track.fileName} ${track.stats.pointCount} ${track.stats.distanceM}`;
  const [comparing, setComparing] = useState<string | null>(null);
  const reliefCode = reliefBlock.use(!!traceKey && comparing === traceKey);
  const usesRelief = elevated || reliefAltitudes || track?.gpx.altitudes === "relief";
  // Un tracé fait ici, ou déjà lu sur le relief, n'a pas d'autre altitude à lui opposer.
  const comparable = !!onAltitudes && (track?.gpx.altitudes === "relief" || !(elevated || reliefAltitudes || onResume || onElevate));
  const fileInput = (
    <input
      type="file" accept=".gpx,application/gpx+xml" className="sr-only" disabled={busy}
      onChange={(event) => {
        const file = event.target.files?.[0];
        if (file) onFile(file);
        event.target.value = "";
      }}
    />
  );

  const source = usesRelief ? "du relief" : "du fichier";
  /** « Raideur et altitudes » : les altitudes en une ligne, puis la légende et le tableau du profil. */
  const detail = (content: ReactNode) => track && (
    <Fold title={t2.detail} open={isOpen("detail")} onToggle={() => onToggle("detail")}>
      <dl className="stats">
        <div className="stats-wide"><dt>Altitudes <small className="pill">{source}</small></dt><dd>{track.stats.minEleM === null ? "Absentes" : `${formatElevation(track.stats.minEleM)} à ${formatElevation(track.stats.maxEleM)}`}</dd></div>
      </dl>
      {content}
    </Fold>
  );

  return (
    <div className="stack">
      {error && <p role="alert" className="notice notice-warn">{error}</p>}
      {!track && (
        <>
          <h2 className="trace-question trace-own">{t2.title}</h2>
          <div className="entries">
            <label className="entry">
              <Icon name="upload" />
              <span className="fold-text">
                <span className="entry-title">{busy ? "Lecture…" : t2.importFile}</span>
                <small>{t2.drop}</small>
              </span>
              {fileInput}
            </label>
            <button type="button" className="entry" onClick={onDraw}>
              <span className="fold-text">
                <span className="entry-title">{t2.draw}</span>
              </span>
            </button>
          </div>
        </>
      )}
      {track && (
        <>
          <header className="trace-head">
            <div>
              <h2 className="track-name">{track.gpx.name}</h2>
              <p className="hint">{track.fileName}</p>
            </div>
            <button type="button" className="button" aria-expanded={isOpen("change")} aria-controls="trace-change" onClick={() => onToggle("change")}>{t2.change}</button>
          </header>
          <div id="trace-change" className="stack trace-change" hidden={!isOpen("change")}>
            <div className="row">
              <label className="button">
                <Icon name="upload" />
                <span>{busy ? "Lecture…" : t2.otherFile}</span>
                {fileInput}
              </label>
              <button type="button" className="button" onClick={onDraw}>{t2.draw}</button>
              <button type="button" className="button button-quiet" onClick={onRemove}>{t2.remove}</button>
            </div>
            {routes}
          </div>
          {track.demo ? <p className="notice notice-warn">{frAtelier.demoNotice}</p> : <p role="status" className="notice">{elevated ? frExplorateur.draw.elevated : onResume ? frExplorateur.draw.done : frExplorateur.imported}</p>}
          {track.gpx.origin && <RouteOriginNotice origin={track.gpx.origin} />}
          <dl className="stats">
            <div><dt>Distance <small className="pill">calculée</small></dt><dd data-testid="stat-distance">{formatDistance(track.stats.distanceM)}</dd></div>
            <div><dt>Montée <small className="pill">calculée</small></dt><dd data-testid="stat-ascent">{track.stats.ascentM === null ? "Inconnue" : `+ ${formatElevation(track.stats.ascentM)}`}</dd></div>
            <div><dt>Descente <small className="pill">calculée</small></dt><dd data-testid="stat-descent">{track.stats.descentM === null ? "Inconnue" : `− ${formatElevation(track.stats.descentM)}`}</dd></div>
            <div><dt>Point haut <small className="pill">{source}</small></dt><dd data-testid="stat-high">{track.stats.maxEleM === null ? "Inconnu" : formatElevation(track.stats.maxEleM)}</dd></div>
          </dl>
          {track.stats.elevation !== "absent"
            ? <ElevationProfile samples={track.samples} cursor={cursor} onCursor={onCursor} relief={usesRelief} detail={detail} />
            : detail(null)}
          {/* Hors du pli : le profil qui apparaît ou disparaît le reconstruit, et le clavier perdrait le choix. */}
          {comparable && isOpen("detail") && (
            <div className="stack">
              <button type="button" className="button" aria-expanded={comparing === traceKey} onClick={() => setComparing(comparing === traceKey ? null : traceKey)}>{frExplorateur.compareRelief}</button>
              {comparing === traceKey && reliefCode.status}
              {reliefCode.module && <reliefCode.module.ReliefCompare key={traceKey} gpx={track.gpx} stats={track.stats} text={track.text} variantText={variantText} onApply={onAltitudes} />}
            </div>
          )}
          {bulletin && (
            <Fold title={frAvalanche.bulletinCrossing.title} open={isOpen("bulletin")} onToggle={() => onToggle("bulletin")}>{bulletin}</Fold>
          )}
          <p className="hint">
            {track.stats.pointCount.toLocaleString("fr-FR")} points, {track.stats.segmentCount} segment{track.stats.segmentCount > 1 ? "s" : ""}.
            {" "}<More label="Calcul du dénivelé">Le dénivelé compte les variations d’au moins {track.stats.ascentThresholdM} m.</More>
          </p>
          {track.gpx.warnings.length > 0 && (
            <ul className="warnings" aria-label="À savoir sur ce fichier">
              {track.gpx.warnings.map((warning) => (
                <li key={warning.code}>{frAtelier.gpxWarnings[warning.code]}{warning.count ? ` (${warning.count})` : ""}</li>
              ))}
            </ul>
          )}
          {onResume && <button type="button" className="button" onClick={onResume}>Reprendre ce tracé</button>}
          {onElevate && (
            <>
              {elevateError && <p role="alert" className="notice notice-warn">{elevateError}</p>}
              <button type="button" className="button" onClick={onElevate} disabled={elevating}>{elevating ? frExplorateur.draw.elevating : frExplorateur.draw.elevate}</button>
              <p className="hint">{frExplorateur.draw.elevateHint}</p>
            </>
          )}
          <div className="row">
            {onConditions
              ? <button type="button" className="button button-primary" onClick={onConditions}><span>{t2.conditions}</span></button>
              : <button type="button" className="button button-primary" onClick={onPrepare}><span>Préparer la sortie</span></button>}
            <button type="button" className="button" onClick={onRecenter}><Icon name="target" /><span>Recentrer sur la trace</span></button>
          </div>
        </>
      )}
    </div>
  );
}

/** Bas de « Sortie » : l'accès aux lieux et couches ; sans trace, aussi la trace fictive et ce qui part. */
export function TraceFooter({ busy, onDemo, onPlaces }: { busy: boolean; onDemo?: () => void; onPlaces: () => void }) {
  return (
    <div className="stack">
      <div className="row">
        {onDemo && <button type="button" className="button" onClick={onDemo} disabled={busy}>Essayer avec une trace fictive</button>}
        <button type="button" className="button button-quiet explore-link" onClick={onPlaces}>{frExplorateur.explore.openLong}</button>
      </div>
      {onDemo && <p className="hint">{frExplorateur.privacy} <More label="Ce qui part, et ce qui reste">{frExplorateur.privacyMore}</More></p>}
    </div>
  );
}
