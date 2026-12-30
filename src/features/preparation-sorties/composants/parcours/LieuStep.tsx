"use client";

import { More } from "@/ui/composants/More";
import { PublicCredits } from "@/features/itineraires/composants/PublicCredits";
import { officialCredits } from "@/features/itineraires/logique/official-sets";
import { modifiedLabel, sourceDay } from "@/features/itineraires/logique/routes";
import Link from "next/link";
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { flushSync } from "react-dom";
import { makeGpxWorker } from "@/shared/gpx/gpx-worker";
import { TraceSearch } from "@/features/itineraires/composants/TraceSearch";
import { usePlaceSearch } from "@/shared/recherche-lieux/usePlaceSearch";
import type { RoutesList } from "@/features/itineraires/donnees/routes";
import { useRoutes } from "@/features/itineraires/composants/useRoutes";
import { MASSIFS, type Massif } from "@/features/massifs/massifs";
import { readGpxOffThread } from "@/shared/gpx/off-thread";
import { GPX_LIMITS, GpxError } from "@/shared/gpx/parse";
import type { SavedOuting } from "@/features/preparation-sorties/logique/sortie/saved";
import { fromRoute } from "@/features/preparation-sorties/logique/dangers/activity";
import { withTrack } from "@/features/preparation-sorties/logique/parcours/draft";
import { basisOf, placeKey, PLACE_NAME_MAX, prepHref, type PrepPlace } from "@/features/preparation-sorties/logique/parcours/prep";
import { momentText, whenText } from "@/features/preparation-sorties/logique/parcours/states";
import { localDay } from "@/features/preparation-sorties/logique/parcours/weather-slots";
import type { RouteSummary } from "@/features/itineraires/logique/c2c";
import { pageUrlOf, routeFileName } from "@/shared/validation/links";
import { MAX_PER_SOURCE, shortList } from "@/features/itineraires/logique/routes";
import type { Place } from "@/shared/recherche-lieux/places";
import { fr } from "@/shared/i18n/fr";
import { traceSearch } from "@/shared/i18n/fr-recherche";
import { useSavedOutings } from "@/features/preparation-sorties/donnees/outing-store";
import { providers } from "@/shared/providers";
import { Gate } from "./Gate";
import { LieuActivity, routeNotice } from "./LieuActivity";
import { LieuDate } from "./LieuDate";
import { LieuMap, written, type Spot } from "./LieuMap";
import { useChoosePlace, useParcours, useStepVisit } from "./PrepContext";
import { RouteRatings } from "./RouteRatings";
import { TrackStatus } from "./TrackStatus";
import { SIDE_PANEL, useMedia } from "@/shared/hooks/useMedia";
import { useTrackRead } from "./useTrack";
import { buildProfile, nearestSample, type ProfileSample } from "@/shared/trace/profile";
import { Fusion } from "@/ui/composants/Fusion";
import { deferred } from "@/ui/composants/deferred";

const t = fr.prepare.place;
const ZONE_SHOWN = 12;
const RESUME_SHOWN = 3;
/** Chiffres et profil de la trace : leur code n'arrive qu'avec elle. */
const trackBlock = deferred(() => import("./TrackBlock"), null);
const NO_SAMPLES: ProfileSample[] = [];
const ROUTES_ENABLED = providers.routes.c2c.enabled || providers.routes.osm.enabled;
const routeFlags = ROUTES_ENABLED ? { c2c: providers.routes.c2c.enabled, osm: providers.routes.osm.enabled, paca: providers.routes.paca?.enabled, hg: providers.routes.hg?.enabled, ch: providers.routes.ch.enabled } : null;
/** Les sources réellement demandées, qu'elles aient répondu ou non. */
const sourceNames = ({ asked, missing, busy, officialAsked = [] }: RoutesList) =>
  (["c2c", "osm", "ch"] as const).filter((source) => [...asked, ...missing, ...busy].includes(source)).map((source): string => fr.routes.sources[source]).concat(officialAsked).join(", ").replace(/, ([^,]*)$/, " et $1");

function Resume({ current }: { current: string | null }) {
  const { outings, status } = useSavedOutings();
  if (status === "error") return <p role="alert" className="notice notice-warn">{fr.prepare.unreadable}</p>;
  const others = outings.filter((outing) => outing.id !== current);
  if (!others.length) return null;
  const open = others.filter((outing) => outing.status !== "faite" && outing.status !== "annulee").slice(0, RESUME_SHOWN);
  const all = <p className="prep-links"><Link className="link-action" href="/fr/sorties" prefetch={false}>{t.allOutings}</Link></p>;
  // Rien à reprendre : pas de titre au-dessus d'une liste vide.
  if (!open.length) return all;
  const line = (outing: SavedOuting) => {
    const when = whenText(basisOf(outing).when) || t.noDate;
    const state = outing.status === "preparation" ? "" : fr.saved.status[outing.status].toLocaleLowerCase("fr");
    return [outing.prep?.place?.name, when, state].filter(Boolean).join(" · ");
  };
  return (
    <section className="prep-section" aria-labelledby="prep-resume">
      <h2 id="prep-resume" className="prep-kicker">{t.resumeTitle}</h2>
      <ul className="prep-list">
        {open.map((outing) => (
          <li key={outing.id}>
            <Link href={prepHref(outing.prep?.step ?? "lieu", outing.id)} aria-label={`${t.resume} : ${outing.title}, ${line(outing)}`}>
              <strong>{outing.title}</strong>
              <span>{line(outing)}</span>
              <em aria-hidden="true">{t.resume}</em>
            </Link>
          </li>
        ))}
      </ul>
      {all}
    </section>
  );
}

function Body({ head }: { head: ReactNode }) {
  useStepVisit("lieu");
  const { outing, update } = useParcours();
  const choosePlace = useChoosePlace();
  const places = usePlaceSearch();
  const routes = useRoutes();
  const place = outing?.prep?.place ?? null;
  const side = useMedia(SIDE_PANEL);
  const [touched, setTouched] = useState<Spot | null>(null);
  /** Une fois le lieu choisi, la recherche, le GPX et les massifs se rangent jusqu'à « Changer de lieu ». */
  const [changing, setChanging] = useState(false);
  const searching = !place || changing;
  const searchBox = useRef<HTMLDivElement>(null);
  const reopen = () => {
    flushSync(() => setChanging(true));
    searchBox.current?.querySelector<HTMLInputElement>('input[type="search"]')?.focus();
  };
  // « Changer de lieu » depuis une autre page : la recherche arrive ouverte.
  useEffect(() => {
    if (window.location.hash !== "#changer") return;
    const frame = requestAnimationFrame(reopen);
    return () => cancelAnimationFrame(frame);
  }, []);
  const { track, failed: unreadable } = useTrackRead(outing?.main?.text ?? null);
  const blocks = trackBlock.use(!!track);
  const samples = useMemo(() => (track ? buildProfile(track.segments) : NO_SAMPLES), [track]);
  const profiled = useMemo(() => samples.some((sample) => sample.ele !== null), [samples]);
  /** Le point choisi vaut pour la trace où il a été pris. */
  const [picked, setPicked] = useState<{ samples: ProfileSample[]; index: number } | null>(null);
  const cursor = picked?.samples === samples ? picked.index : null;
  const setCursor = (index: number | null) => setPicked((now) => {
    if (index === null) return null;
    return now?.samples === samples && now.index === index ? now : { samples, index };
  });
  const onTrackPoint = ({ lng, lat }: Spot) => {
    const nearest = nearestSample(samples, lng, lat);
    if (nearest) setCursor(nearest.index);
  };
  const profile = track && blocks.module && (
    <blocks.module.TrackProfile gpx={track} samples={samples} cursor={cursor} onCursor={setCursor} />
  );
  /** La réponse de recherche déjà utilisée : ses résultats se rangent jusqu'à la recherche suivante. */
  const [used, setUsed] = useState<object | null>(null);
  const [route, setRoute] = useState<"idle" | "asking" | "failed">("idle");
  const [file, setFile] = useState<{ busy: boolean; error: string }>({ busy: false, error: "" });

  const pick = (next: PrepPlace) => {
    setUsed(places.state);
    setTouched(null);
    setChanging(false);
    choosePlace(next);
  };
  const fromSearch = (found: Place): PrepPlace => ({ kind: "lieu", name: found.name.slice(0, PLACE_NAME_MAX), where: found.where, lat: found.lat, lng: found.lng, zoom: found.zoom, source: places.source, url: null });
  const showPlace = (found: Place) => {
    places.mark(found);
    pick(fromSearch(found));
  };
  const pickMassif = (massif: Massif) => pick({ kind: "massif", name: massif.name, where: massif.countries, lng: massif.center[0], lat: massif.center[1], zoom: massif.zoom, source: "alpisafe", url: null });
  const takeSpot = (spot: Spot, zoom: number) => pick({ kind: "carte", name: t.pointName(written(spot)), where: "", ...spot, zoom, source: "carte", url: null });

  const searchZone = (center: Spot) => void routes.find(center, "");

  /** La sortie telle qu'elle est maintenant, pas celle du rendu qui a lancé la demande. */
  const currentOuting = () => {
    let found: SavedOuting | null = null;
    update((now) => (found = now));
    return found as SavedOuting | null;
  };
  const stamp = () => {
    const now = currentOuting();
    return `${now?.id} ${placeKey(now?.prep?.place ?? null)}`;
  };
  const turns = useRef(0);
  // Page quittée : une réponse encore en route n'a plus où se poser.
  useEffect(() => () => void turns.current++, []);
  /** Une réponse lente ne vaut que pour la même sortie, le même lieu, et sans demande plus récente. */
  const awaited = () => {
    const turn = ++turns.current;
    const before = stamp();
    return () => turn === turns.current && stamp() === before;
  };

  /** Ce que le dernier changement d'activité a fait, dit sous le champ. */
  const [notice, setNotice] = useState<string[]>([]);
  /** Une activité choisie par la personne ne change pas. */
  const prefill = (activities: string[]) => update((now) => {
    const result = fromRoute(now, activities);
    if (result.changed !== null) setNotice(routeNotice(result.changed, result.dropped));
    return result.outing;
  });

  /** Joint la trace et son lieu. Une trace déjà là ne part qu'avec l'accord de la personne. `false` : rien n'a changé. */
  const join = (main: NonNullable<SavedOuting["main"]>, at: PrepPlace) => {
    if (currentOuting()?.main && !window.confirm(t.replaceTrack)) return false;
    pick(at);
    update((now) => withTrack(now, main, at));
    return true;
  };

  const pickRoute = async (summary: RouteSummary) => {
    setRoute("asking");
    const stillWanted = awaited();
    const center = summary.at ? { lat: summary.at.lat, lng: summary.at.lon } : (place ?? { lat: 45.5, lng: 6.5 });
    const answer = await routes.openRoute(summary, center);
    if (!answer) return;
    if (!stillWanted()) {
      setRoute("idle");
      return;
    }
    if (answer.status !== "ok") {
      setRoute("failed");
      return;
    }
    const details = answer.route;
    const first = details.segments.find((line) => line.length)?.[0] ?? details.at;
    const bbox = details.bbox;
    const at = first ?? (bbox ? { lat: (bbox[1] + bbox[3]) / 2, lon: (bbox[0] + bbox[2]) / 2 } : null);
    if (!at) {
      setRoute("failed");
      return;
    }
    const next: PrepPlace = { kind: "itineraire", name: details.name.slice(0, PLACE_NAME_MAX), where: "", lat: at.lat, lng: at.lon, zoom: 13, source: details.source, url: details.pageUrl };
    if (details.segments.every((line) => line.length < 2)) {
      pick(next);
      prefill(details.activities);
    } else {
      const [{ elevateLines }, { routeToGpx }] = await Promise.all([import("@/features/carte/relief/terrain-sampler"), import("@/features/itineraires/logique/route-gpx")]);
      const relief = await elevateLines(details.segments, providers.terrain);
      const text = routeToGpx(details, localDay(new Date()), relief.status === "ok" || relief.status === "incomplete" ? relief.elevations : undefined);
      if (stillWanted() && join({ fileName: routeFileName(details.source, details.id), text, demo: false }, next)) prefill(details.activities);
    }
    setRoute("idle");
  };

  const importFile = async (chosen: File) => {
    if (chosen.size > GPX_LIMITS.maxBytes) {
      setFile({ busy: false, error: fr.gpxErrors["too-large"] });
      return;
    }
    setFile({ busy: true, error: "" });
    const stillWanted = awaited();
    try {
      const text = await chosen.text();
      const gpx = await readGpxOffThread(text, makeGpxWorker);
      const first = gpx.segments[0]?.points[0];
      if (!stillWanted()) {
        setFile({ busy: false, error: "" });
        return;
      }
      if (!first) {
        setFile({ busy: false, error: t.importEmpty });
        return;
      }
      const name = (gpx.name?.trim() || chosen.name.replace(/\.gpx$/i, "")).slice(0, PLACE_NAME_MAX);
      join({ fileName: chosen.name, text, demo: false }, { kind: "gpx", name, where: "", lat: first.lat, lng: first.lon, zoom: 12, source: "gpx", url: null });
      setFile({ busy: false, error: "" });
    } catch (error) {
      setFile({ busy: false, error: error instanceof GpxError ? fr.gpxErrors[error.code] : fr.gpxUnreadable });
    }
  };

  const { search } = routes;
  const nothing = places.state.step === "found" && places.state.places.status === "ok" && !places.state.places.places.length;

  const zone = search.step === "found" ? shortList(search.answer.routes, ZONE_SHOWN) : [];
  const zoneResults = (
    <>
      {search.step !== "idle" && (
        <section className="prep-zone-results" aria-labelledby="prep-zone">
          <h2 id="prep-zone" className="prep-kicker">{t.zoneTitle}</h2>
          <p role="status" className="hint">
            {search.step === "asking" ? t.zoneAsking : search.answer.pending?.length ? search.answer.pending.map((source) => fr.routes.pendingSource(source)).join(" ") : search.answer.late ? fr.routes.lateAdded(search.answer.late) : !search.answer.unloaded && !search.answer.routes.length && !search.answer.missing.length && !search.answer.busy.length && !search.answer.notes?.length ? t.zoneNone : ""}
          </p>
          {search.step === "found" && (
            <>
              {search.answer.unloaded && (
                <div role="alert" className="notice notice-warn">
                  <p>{fr.routes.unloaded}</p>
                  <button type="button" className="button button-quiet" data-tone="moyen" onClick={() => void routes.refresh()}>{fr.routes.retry}</button>
                </div>
              )}
              {search.answer.missing.map((source) => <p key={source} role="alert" className="notice notice-warn">{fr.routes.missing[source]}</p>)}
              {search.answer.busy.map((source) => <p key={source} role="alert" className="notice notice-warn">{fr.routes.busy[source]}</p>)}
              {!search.answer.unloaded && <p className="hint">{t.zoneAsked(sourceNames(search.answer), momentText(search.answer.askedAt))}</p>}
              <ul className="prep-list">
                {zone.map((found) => (
                  <li key={`${found.source}-${found.id}`}>
                    <button type="button" onClick={() => void pickRoute(found)}>
                      <strong>{found.name}</strong>
                      <span>{[found.publisher ?? fr.routes.sources[found.source], found.hasGeometry ? t.withTrack : t.withoutTrack, found.source === "off" && found.modified ? modifiedLabel("off", found.id, sourceDay(found.modified)!) : ""].filter(Boolean).join(" · ")}</span>
                    </button>
                    {found.source === "c2c" && (
                      <a className="prep-fiche" href={pageUrlOf(found.source, found.id)} target="_blank" rel="noopener" aria-label={`${t.zoneSheet} : ${found.name}`}>{t.zoneSheet}</a>
                    )}
                  </li>
                ))}
              </ul>
              {search.answer.routes.length > zone.length && <p className="hint">{t.zoneCut(zone.length, search.answer.routes.length)}</p>}
              {search.answer.swissCut > 0 && <p className="hint">{t.swissCut(search.answer.swissCut, MAX_PER_SOURCE)}</p>}
              {(search.answer.busy.length > 0 || !!search.answer.officialFailed?.length) && (
                <div className="hut-actions">
                  <button type="button" className="button button-quiet" data-tone="moyen" disabled={search.refreshing} onClick={() => void routes.refresh()}>{fr.routes.retry}</button>
                </div>
              )}
              {search.answer.notes?.map((note) => <p key={note} role="alert" className="notice notice-warn">{note}</p>)}
              {search.answer.copies > 0 && <p className="hint">{fr.routes.copies(search.answer.copies)}</p>}
              {search.answer.waysCut && <p className="hint">{fr.routes.waysCut}</p>}
              <PublicCredits credits={officialCredits(zone)} />
              {zone.length > 0 && <p className="hint">{fr.routes.credit([...new Set(zone.map((found) => found.source))])}</p>}
            </>
          )}
        </section>
      )}
      <p role="status" className="hint">{route === "asking" ? t.routeAsking : ""}</p>
      {route === "failed" && <p role="alert" className="notice notice-warn">{t.routeFailed}</p>}
    </>
  );
  const massifs = searching && (
    <section className="prep-section" aria-labelledby="prep-massifs">
      <h2 id="prep-massifs" className="prep-kicker">{t.massifs}</h2>
      <div className="prep-massifs">
        <Fusion />
        <ul>
          {MASSIFS.map((massif) => (
            <li key={massif.slug}><button type="button" className="button button-quiet button-petit" aria-pressed={place?.kind === "massif" && place.name === massif.name} onClick={() => pickMassif(massif)}>{massif.name}</button></li>
          ))}
        </ul>
      </div>
    </section>
  );
  // Sur téléphone, les massifs et les préparations gardées passent sous la carte.
  const extra = (
    <>
      {massifs}
      {searching && <Resume current={outing?.id ?? null} />}
    </>
  );

  return (
    <>
      <div className="prep-panel">
        {head}
        {outing && place && (
          <>
            <section className="prep-chosen" aria-labelledby="prep-chosen">
              <h2 id="prep-chosen" className="prep-place-name"><span>{t.chosen} : </span>{place.name}</h2>
              <p className="hint">{[place.where, t.source(t.sources[place.source])].filter(Boolean).join(" · ")}</p>
              <TrackStatus outing={outing} track={track} />
              {unreadable && <p role="alert" className="notice notice-warn">{fr.gpxUnreadable}</p>}
              {track && blocks.status}
              {track && blocks.module && <blocks.module.TrackSummary gpx={track} main={outing.main} />}
              {side && profile}
            </section>
            <LieuDate key={outing.id} outing={outing} />
            <div className="prep-links">
              {!changing && <button type="button" className="button button-quiet button-petit" data-tone="moyen" onClick={reopen}>{fr.prepare.changePlace}</button>}
              {ROUTES_ENABLED && !outing.main && <button type="button" className="button button-quiet button-petit" onClick={() => searchZone(place)}>{traceSearch.around(place.name)}</button>}
            </div>
            <LieuActivity key={`activite-${outing.id}`} outing={outing} notice={notice} onNotice={setNotice} />
            <RouteRatings outing={outing} />
          </>
        )}
        {routeFlags && <p className="hint"><span>{t.sentShort(routeFlags)}</span> <More label="Ce qui part">{t.sent(routeFlags)}</More></p>}
        <div ref={searchBox} className="prep-lieu-search" hidden={!searching}>
          <h2 className="sr-only">{t.searchTitle}</h2>
          <TraceSearch
            search={places} resultsHidden={used === places.state} onPick={showPlace} onPickRoute={(found) => void pickRoute(found)} onAround={(found) => searchZone(found)}
            label={t.searchLabel} placeholder={t.searchExample} helpBeside
          />
          {nothing && used !== places.state && <p className="notice">{t.outside}</p>}
          <details className="prep-import">
            <summary>{t.importTitle}</summary>
            <div className="field">
              <label>
                {t.importField}
                <input type="file" accept=".gpx,application/gpx+xml" disabled={file.busy} onChange={(event) => {
                  const chosen = event.target.files?.[0];
                  if (chosen) void importFile(chosen);
                  event.target.value = "";
                }} />
              </label>
            </div>
            <p role="status" className="hint">{file.busy ? t.importBusy : ""}</p>
          </details>
          {file.error && <p role="alert" className="field-error">{file.error}</p>}
        </div>
        {!outing && <p className="prep-none">{t.none}</p>}
        {side && zoneResults}
        {side && extra}
      </div>

      <LieuMap
        outing={outing} touched={touched} onTouch={setTouched} onTake={takeSpot} onZone={ROUTES_ENABLED ? searchZone : null}
        cursor={cursor === null ? null : samples[cursor]} onTrackPoint={profiled && profile ? onTrackPoint : null}
      />

      {/* Sur téléphone, le profil suit la carte : le point choisi se voit sans que l'un masque l'autre. */}
      {!side && <div className="prep-below">{profile}{zoneResults}{extra}</div>}
    </>
  );
}

/** La carte est l'écran : un bandeau posé dessus pour chercher et dater. */
export function LieuStep({ head }: { head: ReactNode }) {
  const { status } = useParcours();
  const closed = status === "loading" || status === "missing" || status === "error";
  return (
    <div className="prep-lieu">
      {closed ? <div className="prep-panel">{head}<Gate>{null}</Gate></div> : <Body head={head} />}
    </div>
  );
}
