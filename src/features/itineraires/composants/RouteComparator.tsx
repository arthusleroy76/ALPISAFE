"use client";

import { useEffect, useRef, useState } from "react";
import { daySummary, forecastDates, lengthOf, routeKey, type DaySummary, type Span } from "@/features/itineraires/logique/route-compare";
import type { RouteDetails, RouteSummary } from "@/features/itineraires/logique/c2c";
import { outingsUrlOf, pageUrlOf, SKITOUR_OUTINGS_URL } from "@/shared/validation/links";
import { isOld, routeWarning, sourceDay, modifiedLabel } from "@/features/itineraires/logique/routes";
import { officialCredits } from "@/features/itineraires/logique/official-sets";
import { PublicCredits } from "./PublicCredits";
import { formatDistance, formatElevation } from "@/shared/trace/format";
import { formatAmount, formatMoment, formatWhole } from "@/features/meteo-avalanches/meteo/logique/forecast";
import { frRoutesRecherche } from "@/shared/i18n/fr-routes-recherche";
import { fr } from "@/shared/i18n/fr";
import { routeFacts } from "@/shared/i18n/fr-recherche";
import { frComparateur as t } from "@/shared/i18n/fr-comparateur";
import { askHighPointWeather, type PointWeather, type RouteWeather } from "@/features/itineraires/donnees/route-weather";
import type { RouteSheet } from "@/features/itineraires/donnees/routes";
import { providers } from "@/shared/providers";

type Loaded = Extract<RouteSheet, { status: "ok" }>["route"];
/** `undefined` : demande en cours ; `null` : la fiche n'est pas arrivée. */
type Sheets = Record<string, Loaded | null | undefined>;

const range = (span: Span | null, unit: string) =>
  span === null ? t.missing : Math.round(span.min) === Math.round(span.max) ? `${formatWhole(span.min)} ${unit}` : `${formatWhole(span.min)} à ${formatWhole(span.max)} ${unit}`;
const external = (href: string, label: string) => <a href={href} target="_blank" rel="noopener">{frRoutesRecherche.newTab(label)}</a>;

/** `null` : le tableau a été refermé avant que cette fiche soit demandée. */
type Details = (route: RouteSummary, wanted: () => boolean) => Promise<RouteSheet | null>;

/** Les fiches une par une, et plus aucune dès que le tableau est refermé. */
async function readSheets(list: RouteSummary[], details: Details, wanted: () => boolean, onSheet: (key: string, sheet: Loaded | null) => void) {
  for (const route of list) {
    const answer = await details(route, wanted);
    if (!answer || !wanted()) return;
    onSheet(routeKey(route), answer.status === "ok" ? answer.route : null);
  }
}

export default function RouteComparator({ routes, details, onBack }: {
  /** Dans l'ordre des choix. */
  routes: RouteSummary[];
  details: Details;
  onBack: () => void;
}) {
  const [sheets, setSheets] = useState<Sheets>({});
  const [days] = useState(() => forecastDates(Date.now()));
  const [date, setDate] = useState(days[1]);
  const [weather, setWeather] = useState<RouteWeather | "asking" | "stale" | null>(null);
  /** Une réponse météo en vol ne s'affiche pas si les fiches ont été redemandées depuis. */
  const weatherRequest = useRef(0);
  const [thisYear] = useState(() => new Date().getUTCFullYear());
  const title = useRef<HTMLHeadingElement>(null);

  const keep = (key: string, sheet: Loaded | null | undefined) => setSheets((now) => ({ ...now, [key]: sheet }));
  const shown = useRef(false);
  const wanted = () => shown.current;
  useEffect(() => {
    let alive = true;
    shown.current = true;
    // Le titre en haut du panneau : la réserve et le tableau suivent dans la fenêtre.
    title.current?.focus({ preventScroll: true });
    title.current?.scrollIntoView({ block: "start" });
    void readSheets(routes, details, () => alive, keep);
    return () => {
      alive = false;
      shown.current = false;
    };
    // Les itinéraires comparés ne changent pas tant que le comparateur est ouvert.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const asking = routes.some((route) => sheets[routeKey(route)] === undefined);
  const failed = routes.filter((route) => sheets[routeKey(route)] === null);

  const retry = () => {
    weatherRequest.current += 1;
    setWeather((now) => now && "stale");
    failed.forEach((route) => keep(routeKey(route), undefined));
    void readSheets(failed, details, wanted, keep);
  };

  const askWeather = async () => {
    const request = (weatherRequest.current += 1);
    setWeather("asking");
    const answer = await askHighPointWeather(routes.flatMap((route) => {
      const sheet = sheets[routeKey(route)];
      return sheet ? [{ key: routeKey(route), segments: sheet.segments, incomplete: !!(sheet.cut || sheet.gaps) }] : [];
    }));
    if (request === weatherRequest.current) setWeather(answer);
  };

  /** Une ligne du tableau : la même question posée à chaque itinéraire. */
  const row = (label: string, cell: (route: RouteSummary, sheet: Loaded | null | undefined) => React.ReactNode) => (
    <tr key={label}>
      <th scope="row">{label}</th>
      {routes.map((route) => <td key={routeKey(route)}>{cell(route, sheets[routeKey(route)])}</td>)}
    </tr>
  );
  /** Valeur qui n'existe que dans la fiche : « non reçu » et « non fourni » ne disent pas la même chose. */
  const fromSheet = (label: string, cell: (sheet: Loaded, route: RouteSummary) => React.ReactNode) =>
    row(label, (route, sheet) => (sheet === undefined ? "…" : sheet === null ? t.sheetMissing : cell(sheet, route)));

  const received = weather && typeof weather === "object" ? weather : null;
  const weatherRow = (label: string, cell: (day: DaySummary, point: Extract<PointWeather, { status: "ok" }>) => React.ReactNode) =>
    row(label, (route) => {
      const point = received!.points[routeKey(route)];
      if (!point) return t.weather.none["no-sheet"];
      if (point.status !== "ok") return t.weather.none[point.status];
      const day = daySummary(received!.times, point.forecast.hours, received!.timezone, date);
      if (!day) return t.weather.none["no-day"];
      return <>{cell(day, point)}</>;
    });
  /** Valeur de la journée, avec les heures qui la portent quand il en manque, et la réserve sur le point haut. */
  const dayRow = (label: string, value: keyof DaySummary["counts"] | null, text: (day: DaySummary) => string) =>
    weatherRow(label, (day, { point }) => {
      const hours = value === null ? 0 : day.counts[value];
      return (
        <>
          {text(day)}
          {hours > 0 && (hours < day.hours || day.hours < 23) && <small>{t.weather.hours(hours)}</small>}
          {point.partial && <small>{t.weather.partialShort}</small>}
        </>
      );
    });

  return (
    <div className="stack route-comparator">
      <button type="button" className="button button-quiet" onClick={onBack}>{t.back}</button>
      <h3 ref={title} tabIndex={-1}>{t.title}</h3>
      {[...new Set(routes.map((route) => routeWarning(route.source)))].map((warning) => <p key={warning} className="notice notice-warn">{warning}</p>)}
      <p className="hint">{t.lead}</p>
      <p role="status" className="hint">{asking && t.asking}</p>
      {!asking && failed.length > 0 && (
        <div role="alert" className="notice">
          <p>{t.failed(failed.map((route) => route.name).join(" ; "))}</p>
          <button type="button" className="button button-quiet" data-tone="moyen" onClick={retry}>{t.retry}</button>
        </div>
      )}

      <p className="hint">{t.scroll}</p>
      <div className="table-scroll" role="region" aria-label={t.table} tabIndex={0}>
        <table className="route-compare">
          <caption className="sr-only">{t.table}</caption>
          <thead>
            <tr>
              <th scope="col">{t.criterion}</th>
              {routes.map((route) => <th key={routeKey(route)} scope="col">{route.name}</th>)}
            </tr>
          </thead>
          <tbody>
            {row(t.rows.source, (route) => route.publisher ?? fr.routes.sources[route.source])}
            {row(t.rows.activity, (route) => route.activities.map((a) => frRoutesRecherche.activities[a] ?? a.replaceAll("_", " ")).join(", ") || t.missing)}
            {row(t.rows.grade, (route, sheet) => {
              const { grades } = sheet ?? route;
              return grades.length ? grades.map((g) => <span key={g.scale} className="route-compare-line">{fr.routes.grade(g.value, g.scale)}</span>) : t.missing;
            })}
            {row(t.rows.diffUp, (route) => (route.heightDiffUp === null ? t.missing : formatElevation(route.heightDiffUp)))}
            {row(t.rows.elevationMax, (route) => (route.elevationMax === null ? t.missing : formatElevation(route.elevationMax)))}
            {fromSheet(t.rows.length, (sheet, route) => {
              const length = lengthOf(sheet as RouteDetails);
              return length ? <>{formatDistance(length.meters)}<small>{t.lengthFrom[length.from]}{length.partial && ` ; ${t.lengthPartial}`}{length.computed && ` ; ${t.lengthComputed(formatDistance(length.computed.meters))}${length.computed.partial ? ` ; ${t.lengthPartial}` : ""}`}{route.source === "osm-way" && ` ; ${routeFacts.oneWay}`}</small></> : t.missing;
            })}
            {fromSheet(t.rows.orientation, (sheet) => sheet.orientations?.map((o) => t.orientations[o] ?? o).join(", ") || t.missing)}
            {fromSheet(routes.some((route) => route.source === "off") ? t.rows.sourceDate : t.rows.modified, (sheet) => {
              const day = sourceDay(sheet.modified);
              return day ? <>{sheet.source === "off" ? modifiedLabel("off", sheet.id, day) : day}{isOld(sheet.modified, thisYear) && <> (<strong className="pill">{t.old}</strong>)</>}</> : t.missing;
            })}
            {received && (
              <>
                {weatherRow(t.rows.point, (_day, { point }) => (
                  <>{t.weather.pointValue(formatElevation(point.elevation))}{point.partial && <small>{t.weather.pointPartial}</small>}</>
                ))}
                {dayRow(t.rows.temperature, "temperature", (day) => range(day.temperature, "°C"))}
                {dayRow(t.rows.gusts, "gusts", (day) => (day.gustsMax === null ? t.missing : `${formatWhole(day.gustsMax)} km/h`))}
                {dayRow(t.rows.precipitation, "precipitation", (day) => (day.precipitation === null ? t.missing : formatAmount(day.precipitation, "mm")))}
                {dayRow(t.rows.snowfall, "snowfall", (day) => (day.snowfall === null ? t.missing : formatAmount(day.snowfall, "cm")))}
                {dayRow(t.rows.freezing, "freezing", (day) => range(day.freezing, "m"))}
                {dayRow(t.rows.snowDepth, null, (day) => (day.snowDepthNoon === null ? t.missing : `${formatWhole(day.snowDepthNoon)} cm`))}
              </>
            )}
            {row(t.rows.page, (route) => external(pageUrlOf(route.source, route.id), t.page[route.source]))}
            {row(t.rows.returns, (route) => {
              const skis = route.activities.includes("skitouring");
              if (route.source !== "c2c" && !skis) return t.missing;
              return (
                <>
                  {route.source === "c2c" && <span className="route-compare-line">{external(outingsUrlOf(route.id), t.returnsC2c)}</span>}
                  {skis && <span className="route-compare-line">{external(SKITOUR_OUTINGS_URL, t.returnsSki)}</span>}
                </>
              );
            })}
          </tbody>
        </table>
      </div>
      <PublicCredits credits={officialCredits(routes)} />
      {routes.some((route) => route.source === "osm-way" && route.grades.length > 0) && <p className="hint">{fr.routes.contributedGrade}</p>}
      {routes.some((route) => {
        const sheet = sheets[routeKey(route)];
        const length = sheet ? lengthOf(sheet) : null;
        return !!length && (length.from === "trace" || !!length.computed);
      }) && <p className="hint">{routeFacts.computedLimits}</p>}
      <div className="stack">
        <h4>{t.weather.title}</h4>
        {!providers.weather.enabled ? (
          <p className="notice">{t.weather.off}</p>
        ) : (
          <>
            <div className="field">
              <label>
                <span>{t.weather.date}</span>
                <input type="date" min={days[0]} max={days[days.length - 1]} value={date} onChange={(event) => event.target.value && setDate(event.target.value)} />
              </label>
            </div>
            <div className="hut-actions">
              <button type="button" className="button" disabled={asking || weather === "asking"} onClick={() => void askWeather()}>{t.weather.ask}</button>
            </div>
            <p className="hint">{t.weather.sent}</p>
            <p role="status" className="hint">
              {weather === "asking" && t.weather.asking}
              {received && received.times.length > 0 && t.weather.done(formatMoment(received.askedAt / 1000, received.timezone))}
              {weather === "stale" && t.weather.stale}
            </p>
          </>
        )}
      </div>

      <ul className="route-links hint">
        {t.limits.map((limit) => <li key={limit}>{limit}</li>)}
      </ul>
      <p className="hint">{frRoutesRecherche.credit(routes.map((route) => route.source))}</p>
    </div>
  );
}
