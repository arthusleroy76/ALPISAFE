"use client";

import { useEffect, useRef, useState } from "react";
import { daySummary, forecastDates, lengthOf, routeKey, type Span } from "@/domain/outing/route-compare";
import type { RouteDetails, RouteSummary } from "@/domain/routes/c2c";
import { outingsUrlOf, pageUrlOf, SKITOUR_OUTINGS_URL } from "@/domain/routes/links";
import { isOld, ROUTES_WARNING, sourceDay } from "@/domain/routes/routes";
import { formatDistance, formatElevation } from "@/domain/track/format";
import { formatAmount, formatMoment, formatWhole } from "@/domain/weather/forecast";
import { fr } from "@/i18n/fr";
import { frComparateur as t } from "@/i18n/fr-comparateur";
import { askHighPointWeather, type PointWeather, type RouteWeather } from "@/lib/route-weather";
import type { RouteSheet } from "@/lib/routes";

type Loaded = Extract<RouteSheet, { status: "ok" }>["route"];
/** `undefined` : demande en cours ; `null` : la fiche n'est pas arrivée. */
type Sheets = Record<string, Loaded | null | undefined>;

const range = (span: Span | null, unit: string) =>
  span === null ? t.missing : Math.round(span.min) === Math.round(span.max) ? `${formatWhole(span.min)} ${unit}` : `${formatWhole(span.min)} à ${formatWhole(span.max)} ${unit}`;
const external = (href: string, label: string) => <a href={href} target="_blank" rel="noopener">{fr.routes.newTab(label)}</a>;

/** Les fiches une par une : Overpass refuse les demandes simultanées, et le client garde celles déjà reçues. */
async function readSheets(list: RouteSummary[], details: (route: RouteSummary) => Promise<RouteSheet>, onSheet: (key: string, sheet: Loaded | null) => void) {
  for (const route of list) {
    const answer = await details(route);
    onSheet(routeKey(route), answer.status === "ok" ? answer.route : null);
  }
}

export default function RouteComparator({ routes, details, onBack }: {
  /** Dans l'ordre des choix. */
  routes: RouteSummary[];
  details: (route: RouteSummary) => Promise<RouteSheet>;
  onBack: () => void;
}) {
  const [sheets, setSheets] = useState<Sheets>({});
  const [days] = useState(() => forecastDates(Date.now()));
  const [date, setDate] = useState(days[1]);
  const [weather, setWeather] = useState<RouteWeather | "asking" | null>(null);
  const [thisYear] = useState(() => new Date().getUTCFullYear());
  const title = useRef<HTMLHeadingElement>(null);

  const keep = (key: string, sheet: Loaded | null | undefined) => setSheets((now) => ({ ...now, [key]: sheet }));
  useEffect(() => {
    let alive = true;
    title.current?.focus();
    void readSheets(routes, details, (key, sheet) => alive && keep(key, sheet));
    return () => {
      alive = false;
    };
    // Les itinéraires comparés ne changent pas tant que le comparateur est ouvert.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const asking = routes.some((route) => sheets[routeKey(route)] === undefined);
  const failed = routes.filter((route) => sheets[routeKey(route)] === null);

  const retry = () => {
    failed.forEach((route) => keep(routeKey(route), undefined));
    void readSheets(failed, details, keep);
  };

  const askWeather = async () => {
    setWeather("asking");
    setWeather(await askHighPointWeather(routes.flatMap((route) => {
      const sheet = sheets[routeKey(route)];
      return sheet ? [{ key: routeKey(route), segments: sheet.segments }] : [];
    })));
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

  const received = weather && weather !== "asking" ? weather : null;
  const weatherRow = (label: string, cell: (day: NonNullable<ReturnType<typeof daySummary>>, point: Extract<PointWeather, { status: "ok" }>) => React.ReactNode) =>
    row(label, (route) => {
      const point = received!.points[routeKey(route)];
      if (!point) return t.weather.none["no-sheet"];
      if (point.status !== "ok") return t.weather.none[point.status];
      const day = daySummary(received!.times, point.forecast.hours, received!.timezone, date);
      return day ? <>{cell(day, point)}{day.hours < 23 && <small>{t.weather.hours(day.hours)}</small>}</> : t.weather.none["no-day"];
    });

  return (
    <div className="stack">
      <button type="button" className="button button-quiet" onClick={onBack}>{t.back}</button>
      <h3 ref={title} tabIndex={-1}>{t.title}</h3>
      <p className="notice notice-warn">{ROUTES_WARNING}</p>
      <p className="hint">{t.lead}</p>
      <p role="status" className="hint">{asking && t.asking}</p>
      {!asking && failed.length > 0 && (
        <div role="alert" className="notice">
          <p>{t.failed(failed.map((route) => route.name).join(" ; "))}</p>
          <button type="button" className="button button-quiet" onClick={retry}>{t.retry}</button>
        </div>
      )}

      <div className="stack">
        <h4>{t.weather.title}</h4>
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
        </p>
      </div>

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
            {row(t.rows.source, (route) => fr.routes.sources[route.source])}
            {row(t.rows.activity, (route) => route.activities.map((a) => fr.routes.activities[a] ?? a.replaceAll("_", " ")).join(", ") || t.missing)}
            {row(t.rows.grade, (route, sheet) => {
              const { grades } = sheet ?? route;
              return grades.length ? grades.map((g) => <span key={g.scale} className="route-compare-line">{fr.routes.grade(g.value, g.scale)}</span>) : t.missing;
            })}
            {row(t.rows.diffUp, (route) => (route.heightDiffUp === null ? t.missing : formatElevation(route.heightDiffUp)))}
            {row(t.rows.elevationMax, (route) => (route.elevationMax === null ? t.missing : formatElevation(route.elevationMax)))}
            {fromSheet(t.rows.length, (sheet) => {
              const length = lengthOf(sheet as RouteDetails);
              return length ? <>{formatDistance(length.meters)}<small>{t.lengthFrom[length.from]}{length.partial && ` ; ${t.lengthPartial}`}</small></> : t.missing;
            })}
            {fromSheet(t.rows.orientation, (sheet) => sheet.orientations?.map((o) => t.orientations[o] ?? o).join(", ") || t.missing)}
            {fromSheet(t.rows.modified, (sheet) => {
              const day = sourceDay(sheet.modified);
              return day ? <>{day}{isOld(sheet.modified, thisYear) && <> <strong className="pill">{t.old}</strong></>}</> : t.missing;
            })}
            {received && (
              <>
                {weatherRow(t.rows.point, (_day, { point }) => (
                  <>{t.weather.pointValue(formatElevation(point.elevation))}{point.partial && <small>{t.weather.pointPartial}</small>}</>
                ))}
                {weatherRow(t.rows.temperature, (day) => range(day.temperature, "°C"))}
                {weatherRow(t.rows.gusts, (day) => (day.gustsMax === null ? t.missing : `${formatWhole(day.gustsMax)} km/h`))}
                {weatherRow(t.rows.precipitation, (day) => (day.precipitation === null ? t.missing : formatAmount(day.precipitation, "mm")))}
                {weatherRow(t.rows.snowfall, (day) => (day.snowfall === null ? t.missing : formatAmount(day.snowfall, "cm")))}
                {weatherRow(t.rows.freezing, (day) => range(day.freezing, "m"))}
                {weatherRow(t.rows.snowDepth, (day) => (day.snowDepthNoon === null ? t.missing : `${formatWhole(day.snowDepthNoon)} cm`))}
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
      <ul className="route-links hint">
        {t.limits.map((limit) => <li key={limit}>{limit}</li>)}
      </ul>
      <p className="hint">{fr.routes.credit}</p>
    </div>
  );
}
