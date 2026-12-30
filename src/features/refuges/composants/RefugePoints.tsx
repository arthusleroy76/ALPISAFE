"use client";

import { Icon } from "@/ui/composants/Icon";
import { More } from "@/ui/composants/More";
import { useEffect, useRef } from "react";
import type { TrackSegment } from "@/shared/gpx/types";
import { areaAlongTrack, areaAroundCenter, type HutArea } from "@/features/refuges/logique/refuges";
import { askedRoutesArea } from "@/shared/geo/geo";
import { LICENCE_URLS } from "@/shared/validation/links";
import { sourceDay } from "@/features/itineraires/logique/routes";
import type { WaypointDetails, WaypointType } from "@/features/itineraires/logique/waypoints";
import { formatDistance, formatElevation } from "@/shared/trace/format";
import { hutListTexts } from "@/shared/i18n/fr-refuges-liste";
import { frPoints } from "@/shared/i18n/fr-points";
import { providers } from "@/shared/providers";
import type { Refuges } from "./useRefuges";

export type Spot = { id: number | string; name: string; kind: string; lng: number; lat: number };
type Show = (spot: Spot) => void;

const altitude = (value: number | null) => (value === null ? frPoints.c2c.noAltitude : formatElevation(value));
const icon = (type: WaypointType) => (type === "access" ? "start" : type === "waterpoint" ? null : "hut");

/** Points d'eau et passages délicats : une liste à part des hébergements, chaque fiche repliée. */
export function TerrainPoints({ refuges, onShow }: { refuges: Refuges; onShow: Show }) {
  const t = frPoints.terrain;
  const search = refuges.terrain;
  if (search.step === "idle") return null;
  return (
    <section aria-labelledby="terrain-title" className="stack">
      <h3 id="terrain-title">{t.title}</h3>
      <p className="hint">{t.limit}</p>
      {search.step === "failed" && <p role="alert" className="notice">{t.failed}</p>}
      <p aria-live="polite" className="hint">
        {search.step === "asking" && t.asking}
        {search.step === "found" && (search.answer.points.length ? t.found(search.answer.points.length) : t.none)}
      </p>
      {search.step === "found" && (
        <>
          {search.answer.truncated && <p className="notice">{t.truncated}</p>}
          {search.answer.points.length > 0 && (
            <ul className="points" aria-label={t.title}>
              {search.answer.points.map((point) => {
                const modified = sourceDay(point.modified);
                return (
                  <li key={point.id}>
                    <details className="more">
                      <summary className="button button-quiet button-petit">{t.kind[point.type]} : {point.name} · {altitude(point.altitude)} · {hutListTexts.distance(formatDistance(point.distanceM), search.kind)}</summary>
                      {point.texts.map((block) => <p key={block.title} className="hut-text">{block.title} : {block.text}</p>)}
                      <p className="hint">{modified ? t.modified(modified) : t.noDate}</p>
                      <button type="button" className="button button-quiet" onClick={() => onShow({ id: point.id, name: point.name, kind: t.kind[point.type], lng: point.lng, lat: point.lat })}>{frPoints.show}</button>
                      {point.link && <p><a href={point.link} target="_blank" rel="noopener">{t.link}</a></p>}
                    </details>
                  </li>
                );
              })}
            </ul>
          )}
        </>
      )}
    </section>
  );
}

function facts(point: WaypointDetails): Array<[keyof typeof frPoints.c2c.labels, string]> {
  const t = frPoints.c2c;
  const count = (value: number | null) => (value === null ? frPoints.missing : String(value));
  const word = (words: Record<string, string>, value: string | null) => (value && words[value]) || frPoints.missing;
  if (point.type === "access") {
    return [
      ["elevationMin", point.elevationMin === null ? frPoints.missing : formatElevation(point.elevationMin)],
      ["snowClearance", word(t.snowClearance, point.snowClearance)],
      ["publicTransport", word(t.publicTransport, point.publicTransport)],
      ["parkingFee", word(t.parkingFee, point.parkingFee)],
      ["liftAccess", t.yesNo(point.liftAccess)],
    ];
  }
  // La fiche d'un point d'eau chez camptocamp n'a pas de champ de plus : seuls ses textes parlent.
  if (point.type === "waterpoint") return [];
  const { unstaffed } = point;
  return [
    ["capacity", count(point.capacity)],
    ["capacityStaffed", count(point.capacityStaffed)],
    ["custodianship", word(t.custodianship, point.custodianship)],
    ["matress", t.yesNo(unstaffed.matress)],
    ["blanket", t.yesNo(unstaffed.blanket)],
    ["gas", t.yesNo(unstaffed.gas)],
    ["heating", t.yesNo(unstaffed.heating)],
    ["phone", point.phone ?? frPoints.missing],
  ];
}

function Sheet({ refuges, onShow }: { refuges: Refuges; onShow: Show }) {
  const t = frPoints.c2c;
  const open = refuges.waypoint!;
  const title = useRef<HTMLHeadingElement>(null);
  useEffect(() => title.current?.focus(), [open.point.id]);
  const point = open.step === "found" ? open.answer.point : null;
  const modified = sourceDay(point?.modified ?? null);
  const { id, name, type, lat, lng } = open.point;
  return (
    <article className="hut stack" aria-labelledby="waypoint-title">
      <button type="button" className="button button-quiet" onClick={refuges.closeWaypoint}>{frPoints.back}</button>
      <h4 id="waypoint-title" ref={title} tabIndex={-1}>{name}</h4>
      <p>{t.types[type]} · {altitude(open.point.altitude)}</p>
      <button type="button" className="button" onClick={() => onShow({ id: `c2c-${id}`, name, kind: t.types[type], lat, lng })}>{frPoints.show}</button>
      {open.step === "asking" && <p aria-live="polite" className="hint">{t.sheetAsking}</p>}
      {open.step === "failed" && <p role="alert" className="notice">{t.sheetFailed}</p>}
      {open.step === "busy" && <p role="alert" className="notice">{t.busy}</p>}
      {point && (
        <>
          <p className="hint">{t.note}</p>
          <dl className="forecast-facts">
            {facts(point).map(([key, value]) => <div key={key}><dt>{t.labels[key]}</dt><dd>{value}</dd></div>)}
          </dl>
          {point.url && <p><a href={point.url} target="_blank" rel="noopener nofollow">{t.labels.url} (nouvel onglet)</a></p>}
          {point.textLang !== "fr" && point.texts.length > 0 && <p className="hint">{frPoints.prep.lang(point.textLang)}</p>}
          {point.texts.map((block) => (
            <details key={block.key} className="more">
              <summary className="button button-quiet button-petit">{t.texts[block.key]}</summary>
              <p className="hut-text" lang={point.textLang}>{block.text}</p>
            </details>
          ))}
          <p className="hint">{modified ? t.modified(modified) : t.noDate}</p>
          <p className="hint">{t.credit} {!!point.authors.length && t.authors(point.authors)} <a href={LICENCE_URLS.c2c} target="_blank" rel="noopener">{t.licence}</a></p>
        </>
      )}
      <p><a href={`https://www.camptocamp.org/waypoints/${id}`} target="_blank" rel="noopener">{t.link}</a></p>
    </article>
  );
}

/** Points de passage de camptocamp, à part de refuges.info : rien ne part avant le clic. */
export function C2cPoints({ refuges, center, segments, onShow }: { refuges: Refuges; center: { lat: number; lng: number }; segments: ReadonlyArray<TrackSegment>; onShow: Show }) {
  const t = frPoints.c2c;
  const search = refuges.waypoints;
  if (!providers.routes.c2c.enabled) return null;
  const along = segments.length ? areaAlongTrack(segments) : null;
  const tooWide = !!along && !askedRoutesArea(along.bbox.join(","));
  const find = (area: HutArea) => void refuges.findWaypoints(area);
  return (
    <section aria-labelledby="waypoints-title" className="stack">
      <h3 id="waypoints-title">{t.title}</h3>
      <p className="hint">{t.lead} <More label="Envoi à camptocamp">{t.sent}</More></p>
      <div className="hut-actions">
        <button type="button" className="button" disabled={search.step === "asking"} onClick={() => find(areaAroundCenter(center))}>{t.around}</button>
        {along && <button type="button" className="button" disabled={tooWide || search.step === "asking"} onClick={() => find(along)}>{t.along}</button>}
      </div>
      {tooWide && <p className="hint">{t.tooWide}</p>}
      {(search.step === "failed" || search.step === "busy") && <p role="alert" className="notice">{t[search.step]}</p>}
      <p aria-live="polite" className="hint">
        {search.step === "asking" && t.asking}
        {search.step === "found" && !refuges.waypoint && t.found(search.points.length)}
      </p>
      {search.step === "found" && search.truncated && <p className="notice">{t.truncated}</p>}
      {refuges.waypoint && <Sheet refuges={refuges} onShow={onShow} />}
      {!refuges.waypoint && search.step === "found" && search.points.length > 0 && (
        <ul className="places" aria-label={t.list}>
          {search.points.map((point) => {
            const picto = icon(point.type);
            return (
              <li key={point.id}>
                <button type="button" onClick={() => void refuges.showWaypoint(point)}>
                  <strong>{picto && <Icon name={picto} size={16} />} {point.name}</strong>
                  <span>{t.types[point.type]} · {altitude(point.altitude)} · {hutListTexts.distance(formatDistance(point.distanceM), search.kind)} · camptocamp</span>
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
