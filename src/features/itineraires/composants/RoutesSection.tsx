"use client";

import { trackOrderNotice } from "@/features/itineraires/logique/warning";
import { Icon } from "@/ui/composants/Icon";
import { More } from "@/ui/composants/More";
import dynamic from "next/dynamic";
import { useEffect, useRef } from "react";
import type { ActivityId } from "@/features/preparation-sorties/logique/sortie/rating";
import { ROUTE_ACTIVITIES, type RouteActivity, type RouteDetails, type RouteSummary } from "@/features/itineraires/logique/c2c";
import { activityIconOf } from "@/features/itineraires/logique/activity-icon";
import { applyFilters } from "@/features/itineraires/logique/filters";
import { lengthOf, MAX_COMPARED, MIN_COMPARED, routeKey } from "@/features/itineraires/logique/route-compare";
import { GRADE_ORDER } from "@/features/itineraires/logique/scale-order";
import { outingsUrlOf, pageUrlOf, SKITOUR_OUTINGS_URL } from "@/shared/validation/links";
import { osmSearches } from "@/features/itineraires/logique/osm";
import { skitourOn } from "@/features/itineraires/logique/skitour";
import { isOld, routeWarning, sourceDay, MAX_PER_SOURCE, isDatedLayer, modifiedLabel } from "@/features/itineraires/logique/routes";
import { officialCredits } from "@/features/itineraires/logique/official-sets";
import { PublicCredits } from "./PublicCredits";
import { entersSwitzerland } from "@/features/itineraires/logique/closures";
import type { Closures } from "./useClosures";
import { formatDistance, formatElevation } from "@/shared/trace/format";
import { frRoutesRecherche } from "@/shared/i18n/fr-routes-recherche";
import { fr } from "@/shared/i18n/fr";
import { frTraces } from "@/shared/i18n/fr-traces";
import { frChoix } from "@/shared/i18n/fr-comparateur";
import { routeFacts } from "@/shared/i18n/fr-recherche";
import { providers } from "@/shared/providers";
import { OrientationRose } from "@/ui/composants/OrientationRose";
import { RoutesFilters } from "./RoutesFilters";
// Importé avec ce bloc, et non à la demande : hors ligne, son morceau manquant ferait tomber la page.
import SkitourSection from "./SkitourSection";
import type { OpenRoute, Routes } from "./useRoutes";

type Loaded = RouteDetails & { cut?: boolean; gaps?: boolean };
type Segments = RouteDetails["segments"];

const t = fr.routes;
const sheetBusy = { ...frRoutesRecherche.sheetBusy, ...frTraces.sheetBusy };
const noTraceSheet = { ...frRoutesRecherche.noTraceSheet, ...frTraces.noTraceSheet };
const sheetSource = { ...frRoutesRecherche.sheetSource, ...frTraces.sheetSource };
const RoutePrep = dynamic(() => import("./RoutePrep"), { loading: () => <p role="status" className="hint">Chargement…</p> });
/** Chargé à l'ouverture seulement : le budget de poids de la carte est presque plein. */
const RouteComparator = dynamic(() => import("./RouteComparator"), { loading: () => <p role="status" className="hint">Chargement…</p> });
const SwissClosures = dynamic(() => import("./SwissClosures"), { loading: () => <p role="status" className="hint">Chargement…</p> });

const activitiesOf = (route: RouteSummary) => route.activities.map((a) => frRoutesRecherche.activities[a] ?? a.replaceAll("_", " ")).join(", ");
/** Chaque cotation avec son échelle, telle que la source l'écrit ; jamais de note déduite. */
const gradesOf = (route: RouteSummary, short = false) => (route.grades.length ? route.grades.map((g) => (short ? frTraces.gradeShort : t.grade)(g.value, g.scale)).join(" ; ") : t.ungraded);
const heightsOf = (route: RouteSummary, short = false) =>
  [
    route.heightDiffUp !== null && (short ? frRoutesRecherche.heightDiffShort : frRoutesRecherche.heightDiff)(formatElevation(route.heightDiffUp)),
    route.elevationMax !== null && (short ? frRoutesRecherche.elevationMaxShort : frRoutesRecherche.elevationMax)(formatElevation(route.elevationMax)),
  ]
    .filter(Boolean)
    .join(" · ");

const enabledSources = () => (["c2c", "osm", "ch"] as const).filter((source) => providers.routes[source].enabled);
/** Longueur de la liste : ce que la source annonce, ou ce qui se calcule sur le tracé reçu avec elle. */
const listLength = (route: RouteSummary) => {
  if (!route.lengthM || !route.lengthFrom) return "";
  return route.source === "osm-way" ? `${formatDistance(route.lengthM)} ${routeFacts.oneWayShort}` : routeFacts.lengthShort(formatDistance(route.lengthM), route.lengthFrom);
};

const computedShown = (details: Loaded) => {
  const length = lengthOf(details);
  return !!length && (length.from === "trace" || !!length.computed);
};

/** Dans la fiche : la valeur annoncée d’abord, la valeur calculée à côté quand les deux existent. */
function LengthFact({ details }: { details: Loaded }) {
  const length = lengthOf(details);
  if (!length) return null;
  return (
    <li>
      <Icon name="routeGeneric" size={18} />{" "}
      {routeFacts.length(formatDistance(length.meters), length.from)}
      {length.partial && ` ; ${routeFacts.lengthPartial}`}
      {length.computed && `. ${routeFacts.computed(formatDistance(length.computed.meters))}${length.computed.partial ? ` ; ${routeFacts.lengthPartial}` : ""}`}
      {details.source === "osm-way" && ` ; ${routeFacts.oneWay}`}
    </li>
  );
}

/** Un sentier public montre sa date dès la liste, avec son sens. */
const listDate = (route: RouteSummary) => {
  const day = route.source === "off" ? sourceDay(route.modified ?? null) : null;
  return day ? modifiedLabel("off", route.id, day) : "";
};

function Source({ route }: { route: RouteSummary }) {
  return <span className="pill">{route.publisher ?? t.sources[route.source]}</span>;
}

/** Une ligne par fait, pictogramme et texte : l'information ne tient jamais au seul dessin. */
function Facts({ route, details }: { route: RouteSummary; details: Loaded | null }) {
  const f = routeFacts;
  return (
    <>
      <p className="route-facts">
        <span><Icon name={activityIconOf(route.activities)} size={18} /> <Source route={route} />{route.activities.length > 0 && ` · ${activitiesOf(route)}`}</span>
      </p>
      <ul className="route-facts route-facts-list" aria-label={f.list}>
        {route.elevationMax !== null && <li><Icon name="elevationMax" size={18} /> {f.elevationMax(formatElevation(route.elevationMax))}</li>}
        {route.heightDiffUp !== null && <li><Icon name="ascent" size={18} /> {f.ascent(formatElevation(route.heightDiffUp))}</li>}
        {details && <LengthFact details={details} />}
        <li><Icon name="grade" size={18} /> {route.grades.length ? f.grade(gradesOf(route)) : f.ungraded}</li>
      </ul>
      {details && computedShown(details) && <p className="hint">{routeFacts.computedLimits}</p>}
      {route.source === "osm-way" && route.grades.length > 0 && <p className="hint">{t.contributedGrade}</p>}
      <OrientationRose orientations={route.orientations ?? []} />
    </>
  );
}

function Actions({ details, hasTrack, busy, onPreview, onLoad, onVariant }: {
  details: Loaded; hasTrack: boolean; busy: boolean; onPreview: (segments: Segments) => void; onLoad: (details: Loaded) => void; onVariant?: (details: Loaded) => void;
}) {
  return (
    <>
      <div className="hut-actions">
        <button type="button" className="button" onClick={() => onPreview(details.segments)}>{frRoutesRecherche.preview}</button>
        {!hasTrack && <button type="button" className="button button-primary" disabled={busy} onClick={() => onLoad(details)}>{frRoutesRecherche.load}</button>}
      </div>
      {hasTrack && (
        <>
          <div className="hut-actions">
            <button type="button" className="button" data-tone="moyen" aria-describedby="route-replace" disabled={busy} onClick={() => onLoad(details)}>{frRoutesRecherche.replace}</button>
            {onVariant && <button type="button" className="button" disabled={busy} onClick={() => onVariant(details)}>{frRoutesRecherche.variant}</button>}
          </div>
          <p id="route-replace" className="hint">{frRoutesRecherche.replaceNote}</p>
        </>
      )}
      <p role="status" className="hint">{busy && frRoutesRecherche.loading}</p>
    </>
  );
}

/** Liens vers les retours chez leurs sources : rien n'est lu ni recopié, et aucune date de sortie n'est affichée. */
function Returns({ route }: { route: RouteSummary }) {
  const r = frRoutesRecherche.returns;
  const skis = route.activities.includes("skitouring");
  return (
    <section aria-labelledby="route-returns" className="route-returns stack">
      <h4 id="route-returns">{r.title}</h4>
      <p className="hint">{r.unread}</p>
      {(route.source === "c2c" || skis) && (
        <ul className="route-links">
          {route.source === "c2c" && <li><a href={outingsUrlOf(route.id)} target="_blank" rel="noopener">{frRoutesRecherche.newTab(r.c2c)}</a></li>}
          {skis && <li><a href={SKITOUR_OUTINGS_URL} target="_blank" rel="noopener">{frRoutesRecherche.newTab(r.skitour)}</a></li>}
        </ul>
      )}
    </section>
  );
}

function Sheet({ open, closures, backLabel, onBack, onRetry, onImport, ...actions }: {
  open: OpenRoute; closures: Closures; backLabel: string; onBack: () => void; onRetry: () => void; hasTrack: boolean; busy: boolean;
  onPreview: (segments: Segments) => void; onLoad: (details: Loaded) => void; onVariant?: (details: Loaded) => void; onImport?: (file: File) => void;
}) {
  const title = useRef<HTMLHeadingElement>(null);
  // La fiche prend la place de la liste : le clavier et la lecture d'écran la suivent.
  useEffect(() => title.current?.focus(), [open.route.source, open.route.id]);
  const { route } = open;
  const thisYear = new Date(open.askedAt).getUTCFullYear();
  const details = open.step === "found" ? open.answer.route : null;
  const modified = sourceDay(details?.modified ?? null);
  const traced = !!details && details.segments.length > 0;
  const source = details?.pageUrl ?? pageUrlOf(route.source, route.id);
  const inSwitzerland = providers.routes.ch.enabled && !!details && details.segments.length > 0 && entersSwitzerland(details.segments);
  // La date dit quand la fiche a été modifiée chez sa source : ni la date d'une sortie, ni la fraîcheur des conditions.
  const dated = details && (
    <>
    <p className="hint">
      {modified ? modifiedLabel(details.source, details.id, modified) : t.noDate}
      {isOld(details.modified, thisYear) && <> (<strong className="pill">{t.old}</strong>)</>}
      {modified && isDatedLayer(details.source) && <>. {t.notSurvey}</>}
    </p>
    {details.note && <p className="hint">{details.note}</p>}
    </>
  );
  return (
    <article className="hut stack route-sheet" aria-labelledby="route-title" data-trace={details ? (traced ? "contributeurs" : "aucun") : undefined}>
      <button type="button" className="button button-quiet route-back" onClick={onBack}>{backLabel}</button>
      <h3 id="route-title" ref={title} tabIndex={-1}>{route.name}</h3>
      <Facts route={details ?? route} details={details} />
      {open.step === "asking" && <p role="status" className="hint">{frRoutesRecherche.sheetAsking}</p>}
      {open.step === "failed" && <p role="alert" className="notice">{frRoutesRecherche.sheetFailed}</p>}
      {open.step === "busy" && (
        <div role="alert" className="notice">
          <p>{sheetBusy[route.source]}</p>
          <button type="button" className="button button-quiet" data-tone="moyen" onClick={onRetry}>{frRoutesRecherche.retry}</button>
        </div>
      )}
      {details && traced && (
        <>
          {/* Un seul message par état : ici, un tracé existe et vient de contributeurs. */}
          <p className="notice notice-warn">{routeWarning(details.source)}</p>
          {dated}
          {details.cut && <p className="notice">{t.cut}</p>}
          {details.gaps && <p className="notice">{t.gaps}</p>}
          {trackOrderNotice(details.source, details.unordered) && <p className="notice notice-warn">{trackOrderNotice(details.source, details.unordered)}</p>}
          <Actions details={details} {...actions} />
        </>
      )}
      {details && !traced && (
        <>
          <p className="notice">{noTraceSheet[details.source]}</p>
          {dated}
          <p className="hint">{frRoutesRecherche.noTraceNext}</p>
          <div className="hut-actions">
            <a className="button button-primary" href={source} target="_blank" rel="noopener">{sheetSource[route.source]}</a>
            {onImport && (
              <label className="button">
                <Icon name="upload" />
                <span>{frRoutesRecherche.importGpx}</span>
                <input
                  type="file" accept=".gpx,application/gpx+xml" className="sr-only"
                  onChange={(event) => {
                    const file = event.target.files?.[0];
                    if (file) onImport(file);
                    event.target.value = "";
                  }}
                />
              </label>
            )}
          </div>
        </>
      )}
      {details?.advice && (
        <section aria-labelledby="route-advice" className="stack">
          <h4 id="route-advice">{frTraces.adviceTitle}</h4>
          <p>{details.advice}</p>
          <p className="hint">{frTraces.adviceNote}</p>
        </section>
      )}
      {details?.prep && <RoutePrep prep={details.prep} />}
      {details && inSwitzerland && (
        <section aria-labelledby="route-closures" className="stack">
          <h4 id="route-closures">{frTraces.closuresTitle}</h4>
          <SwissClosures closures={closures} search={details.segments} lines={details.segments} partial={!!(details.cut || details.gaps)} title="h5" />
        </section>
      )}
      <Returns route={route} />
      <ul className="route-links">
        {(!details || traced) && <li><a href={source} target="_blank" rel="noopener">{t.page[route.source]}</a></li>}
        {details?.links.filter((link) => link.url !== outingsUrlOf(route.id)).map((link) => <li key={link.url}><a href={link.url} target="_blank" rel="noopener">{frRoutesRecherche.newTab(link.label)}</a></li>)}
      </ul>
      {details && (
        <p className="hint">
          <a href={details.source === "c2c" ? details.licence.attributionUrl : details.pageUrl} target="_blank" rel="noopener">{details.source === "off" ? details.licence.name : t.attribution[details.source]}</a>
        </p>
      )}
      {details?.source === "off" && <p className="hint"><a href={details.licence.url} target="_blank" rel="noopener">{t.licenceTextOfficial}</a></p>}
      {details?.source === "ch" && <p className="hint"><a href={details.licence.url} target="_blank" rel="noopener">{t.licenceTextSwiss}</a></p>}
      {details?.source === "c2c" && (
        <p className="hint">
          {!!details.authors?.length && <>{t.authors(details.authors)} </>}
          <a href={details.licence.url} target="_blank" rel="noopener">{t.licenceText}</a>
        </p>
      )}
    </article>
  );
}

export function RoutesSection({ routes, closures, activity, onPreview, onLoad, onVariant, onImport, hasTrack, busy = false, backLabel }: {
  routes: Routes;
  closures: Closures;
  /** Activité de la sortie : le filtre part d'elle, et « Toutes » quand elle n'est pas choisie. */
  activity: ActivityId | "";
  onPreview: (segments: Segments) => void;
  onLoad: (details: Loaded) => void;
  onVariant?: (details: Loaded) => void;
  hasTrack: boolean;
  /** Une trace est en cours de lecture (altitudes du relief comprises) : les boutons de chargement attendent. */
  busy?: boolean;
  /** Import d'un GPX depuis une fiche sans tracé. */
  onImport?: (file: File) => void;
  /** Libellé du retour d'une fiche ouverte hors de la liste de zone (recherche par nom). */
  backLabel?: string;
}) {
  const { search, open } = routes;
  // Le filtre part de l'activité de la sortie ; un choix fait ici tient tant qu'elle ne change pas.
  const chosen = routes.choice && routes.choice.from === activity ? routes.choice.value : activity;
  const enabled = enabledSources();
  /** Sources qui ont répondu, pour la phrase de liste vide. */
  const silent = search.step === "found" ? [...(search.answer.pending ?? []), ...(search.answer.officialFailed ?? [])] : [];
  const searched = search.step === "found" ? [...search.answer.asked.map((source) => frTraces.searched[source]), ...(search.answer.officialAsked ?? []).filter((name) => !silent.includes(name))].join(", ") : "";
  const refreshing = search.step === "found" && !!search.refreshing;
  const all = search.step === "found" ? search.answer.routes : [];
  const filtered = applyFilters(all, routes.filters, GRADE_ORDER);
  /** Itinéraire dont on vient de fermer la fiche : le clavier y revient. */
  const returnTo = useRef<string | null>(null);
  const list = useRef<HTMLUListElement>(null);
  useEffect(() => {
    if (open || !returnTo.current) return;
    list.current?.querySelector<HTMLButtonElement>(`[data-route="${returnTo.current}"]`)?.focus();
    returnTo.current = null;
  }, [open]);
  // Une nouvelle liste : sur la feuille du téléphone, juste de quoi montrer le premier résultat sans défiler à la main.
  useEffect(() => {
    if (search.step !== "found" || search.refreshing || search.answer.late) return;
    list.current?.querySelector<HTMLElement>("button")?.scrollIntoView({ block: "nearest" });
  }, [search]);
  const { chosen: picked, comparing } = routes;
  const compareButton = useRef<HTMLButtonElement>(null);
  const wasComparing = useRef(comparing);
  // Le tableau fermé, le clavier revient au bouton qui l'a ouvert.
  useEffect(() => {
    if (wasComparing.current && !comparing) compareButton.current?.focus();
    wasComparing.current = comparing;
  }, [comparing]);
  const isPicked = (route: RouteSummary) => picked.some((other) => routeKey(other) === routeKey(route));
  /** Cochés mais absents de la liste filtrée : sans case à l'écran, il leur faut leur propre bouton. */
  const hidden = picked.filter((route) => !filtered.shown.some((other) => routeKey(other) === routeKey(route)));
  const back = () => {
    if (open) returnTo.current = `${open.route.source}-${open.route.id}`;
    routes.close();
  };
  /** Le filtre d'activité est envoyé aux sources : le changer relance la même zone, sans toucher au cadrage. */
  const refilter = (value: RouteActivity | "") => {
    routes.choose({ value, from: activity });
    if (search.step === "found") void routes.find(search.area.center, value);
  };
  const activityLabel = ROUTE_ACTIVITIES.find((item) => item.id === chosen)?.label;
  return (
    <section aria-labelledby="routes-title" className="stack routes-section">
      {open ? <h2 id="routes-title" className="sr-only">{frRoutesRecherche.title}</h2> : (
        <>
          <h2 id="routes-title">{frRoutesRecherche.zoneTitle}</h2>
          <p className="hint">{enabled.includes("ch") ? frTraces.lead : frRoutesRecherche.lead} <More>{frRoutesRecherche.sent(enabled.filter((source) => source !== "ch").map((source) => t.sources[source]).join(" et "), enabled.includes("c2c"))}{enabled.includes("ch") && ` ${frTraces.sentSwiss}`}{(providers.routes.paca?.enabled || providers.routes.hg?.enabled) && ` ${frTraces.sentOfficial({ paca: !!providers.routes.paca?.enabled, hg: !!providers.routes.hg?.enabled })}`}</More></p>
          <div className="results-filter">
            <div className="field">
              <label>
                <span>{frRoutesRecherche.activity}</span>
                <select value={chosen} disabled={search.step === "asking"} onChange={(event) => refilter(event.target.value as RouteActivity | "")}>
                  <option value="">{frRoutesRecherche.all}</option>
                  {ROUTE_ACTIVITIES.map((item) => <option key={item.id} value={item.id}>{item.label}</option>)}
                </select>
              </label>
            </div>
            {chosen && search.step === "found" && <button type="button" className="button" onClick={() => refilter("")}>{frRoutesRecherche.allActivities}</button>}
          </div>
          {chosen && activityLabel && search.step === "found" && <p className="hint">{frRoutesRecherche.filtered(activityLabel)}</p>}
          {providers.routes.osm.enabled && !osmSearches(chosen) && <p className="hint">{frRoutesRecherche.osmHikingOnly}</p>}
          {search.step === "found" && enabled.includes("c2c") && (chosen === "" || chosen === "escalade") && <p className="hint">{frTraces.multiPitchOnly}</p>}
          {search.step === "idle" && <p className="hint">{frRoutesRecherche.zoneIdle}</p>}
        </>
      )}
      {search.step === "found" && !open && (
        <>
          {search.answer.unloaded && (
            <div role="alert" className="notice">
              <p>{frRoutesRecherche.unloaded}</p>
              <button type="button" className="button button-quiet" data-tone="moyen" disabled={refreshing} onClick={() => void routes.refresh()}>{frRoutesRecherche.retry}</button>
            </div>
          )}
          {search.answer.missing.map((source) => <p key={source} role="alert" className="notice">{frRoutesRecherche.missing[source]}</p>)}
          {search.answer.busy.map((source) => <p key={source} role="alert" className="notice">{frRoutesRecherche.busy[source]}</p>)}
          {search.answer.notes?.map((note) => <p key={note} role="alert" className="notice">{note}</p>)}
          {search.answer.copies > 0 && <p className="hint">{frRoutesRecherche.copies(search.answer.copies)}</p>}
          {search.answer.swissCut > 0 && <p className="hint">{frTraces.swissCut(MAX_PER_SOURCE, search.answer.swissCut)}</p>}
          {search.answer.waysCut && <p className="hint">{frRoutesRecherche.waysCut}</p>}
          {(search.answer.busy.length > 0 || !!search.answer.officialFailed?.length) && (
            <div className="hut-actions">
              <button type="button" className="button" data-tone="moyen" disabled={refreshing} onClick={() => void routes.refresh()}>{frRoutesRecherche.retry}</button>
            </div>
          )}
        </>
      )}
      <p role="status" className="hint">
        {search.step === "found" && !open && search.answer.pending?.map((source) => `${frRoutesRecherche.pendingSource(source)} `)}
        {search.step === "found" && !open && !!search.answer.late && `${frRoutesRecherche.lateAdded(search.answer.late)} `}
        {(search.step === "asking" || refreshing) && frRoutesRecherche.asking}
        {search.step === "found" && !open && !refreshing && frTraces.found(all.length, search.area.center, searched, all.filter((route) => !Number.isFinite(route.distanceM)).length)}
        {search.step === "found" && !open && !refreshing && filtered.active.length > 0 && (
          <> {filtered.shown.length ? frRoutesRecherche.filters.count(filtered.shown.length, all.length) : frRoutesRecherche.filters.none(all.length)}</>
        )}
      </p>
      {open && (
        <Sheet
          open={open} closures={closures} backLabel={search.step === "found" ? frRoutesRecherche.back : backLabel ?? frRoutesRecherche.close} onBack={back} onRetry={() => void routes.retry()}
          hasTrack={hasTrack} busy={busy} onPreview={onPreview} onLoad={onLoad} onVariant={onVariant} onImport={onImport}
        />
      )}
      {search.step === "found" && comparing && (
        <RouteComparator routes={picked} details={routes.details} onBack={() => routes.setComparing(false)} />
      )}
      {search.step === "found" && !comparing && (
        <>
          {!open && all.length > 0 && (
            <RoutesFilters routes={all} filters={routes.filters} result={filtered} open={routes.filtersOpen} onToggle={() => routes.setFiltersOpen((value) => !value)} onChange={routes.setFilters} />
          )}
          {!open && all.length >= MIN_COMPARED && (
            <div className="route-choice">
              <p className="hint">{frChoix.hint}</p>
              <p aria-live="polite" className="hint">{picked.length > 0 && frChoix.count(picked.length)} {picked.length === MAX_COMPARED && frChoix.full}</p>
              {/* Dits par leur nom : un filtre peut les masquer de la liste sans les décocher. */}
              {picked.length > 0 && <p className="hint">{frChoix.chosen} : {picked.map((route) => route.name).join(" ; ")}</p>}
              {hidden.length > 0 && (
                <>
                  <p className="hint">{frChoix.hidden}</p>
                  <div className="hut-actions">
                    {hidden.map((route) => (
                      <button key={routeKey(route)} type="button" className="button button-quiet" data-tone="danger" onClick={() => routes.toggle(route)}>{frChoix.uncheck(route.name)}</button>
                    ))}
                  </div>
                </>
              )}
            </div>
          )}
          {!open && filtered.shown.some((route) => route.lengthFrom === "trace") && <p className="hint">{routeFacts.computedLimits}</p>}
          {!open && filtered.shown.length > 0 && (
            <ul className="places" aria-label={frRoutesRecherche.list} ref={list}>
              {filtered.shown.map((route) => {
                // Trois lignes au plus : le nom, d'où et quoi, puis cotation et chiffres. Les mots entiers sont dans la fiche.
                const heights = [listLength(route), heightsOf(route, true)].filter(Boolean).join(" · ");
                return (
                  <li key={`${route.source}-${route.id}`} className="route-pick">
                    <label className="route-check">
                      <input
                        type="checkbox" aria-label={frChoix.pick(route.name)} checked={isPicked(route)}
                        disabled={!isPicked(route) && picked.length >= MAX_COMPARED} onChange={() => routes.toggle(route)}
                      />
                    </label>
                    <button type="button" className="route-row" data-route={`${route.source}-${route.id}`} onClick={() => void routes.show(route)}>
                      <strong className="route-name"><Icon name={activityIconOf(route.activities)} size={18} /> {route.name}</strong>
                      <span>
                        <Source route={route} />{route.activities.length > 0 && ` · ${activitiesOf(route)}`} · {Number.isFinite(route.distanceM) ? frRoutesRecherche.distanceShort(formatDistance(route.distanceM)) : route.source === "ch" || route.source === "off" ? frTraces.inArea : frRoutesRecherche.noPosition}
                        {!route.hasGeometry && <> · <span className="pill">{frRoutesRecherche.noTrace}</span></>}
                      </span>
                      <span>{[gradesOf(route, true), heights, listDate(route)].filter(Boolean).join(" · ")}</span>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
          {!open && <PublicCredits credits={officialCredits(filtered.shown)} />}
          {!open && picked.length > 0 && (
            // Hors du bloc ci-dessus : collés en bas du panneau (le haut est pris par la poignée sur téléphone), ils restent à portée pendant qu'on coche dans la liste.
            <div className="hut-actions route-go">
              <button type="button" ref={compareButton} className="button button-primary" disabled={picked.length < MIN_COMPARED} onClick={() => routes.setComparing(true)}>{frChoix.compare(picked.length)}</button>
              <button type="button" className="button button-quiet" data-tone="danger" onClick={routes.clearChosen}>{frChoix.clear}</button>
            </div>
          )}
        </>
      )}
      {(open || search.step === "found") && <p className="hint">{frRoutesRecherche.credit(enabled)}</p>}
      {/* Masqué plutôt que retiré derrière une fiche : ses résultats restent au retour. Une nouvelle zone repart de zéro. */}
      {skitourOn && search.step === "found" && (chosen === "" || chosen === "ski") && (
        <div hidden={!!open || comparing}><SkitourSection key={`${search.area.center.lat},${search.area.center.lng}`} center={search.area.center} /></div>
      )}
    </section>
  );
}
