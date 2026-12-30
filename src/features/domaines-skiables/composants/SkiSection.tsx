"use client";

import { useRef } from "react";
import { More } from "@/ui/composants/More";
import { MAX_AREAS, MAX_PISTES, type SkiAnswer, type SkiArea } from "@/features/domaines-skiables/logique/areas";
import { frSki as t, type SkiOrigin } from "@/shared/i18n/fr-ski";
import { formatDistance } from "@/shared/trace/format";
import type { Ski } from "./useSki";

const OSM = "https://www.openstreetmap.org";
const DAY = new Intl.DateTimeFormat("fr-FR", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
/** « 6 novembre 2020 », `null` pour une date absente. */
const modifiedDay = (date: string | null) => (date ? DAY.format(new Date(`${date}T00:00:00Z`)) : null);

function summary({ areas, pistes, areasCapped, pistesCapped }: SkiAnswer, origin: SkiOrigin) {
  if (!areas.length && !pistes.length && !areasCapped && !pistesCapped) return t.none;
  const drawn = `${t.pistes(pistes.length)}${pistes.length ? t.onMap : ""}.`;
  if (!areasCapped && !pistesCapped) return areas.length ? `${t.areas(areas.length)} · ${drawn}` : `${t.noArea} ${drawn[0].toUpperCase()}${drawn.slice(1)}`;
  return [
    areasCapped ? t.capped.areas(MAX_AREAS, origin) : areas.length ? `${t.areas(areas.length)}.` : t.noArea,
    pistesCapped ? t.capped.pistes(MAX_PISTES) : drawn[0].toUpperCase() + drawn.slice(1),
  ].join(" ");
}

/** Domaines skiables d'OpenStreetMap autour d'un point, à la demande. */
export function SkiSection({ ski, center, origin = "center", onShow, onShowPistes }: {
  ski: Ski;
  center: { lat: number; lng: number };
  origin?: SkiOrigin;
  onShow: (area: SkiArea) => void;
  /** Sans lui, pas de bouton : la grande carte montre déjà les pistes. */
  onShowPistes?: () => void;
}) {
  const { search } = ski;
  const asking = search.step === "asking";
  const prep = origin === "center" ? "center" : "prep";
  const searchButton = useRef<HTMLButtonElement>(null);
  const answer = search.step === "found" ? search.list.answer : null;
  return (
    <>
      <p className="hint">{t.intro[origin]} <More>{t.sent[origin]}</More></p>
      {/* `aria-disabled` et non `disabled` : le bouton garde le focus pendant la demande. */}
      <button ref={searchButton} type="button" className="button" aria-disabled={asking} onClick={() => { if (!asking) void ski.find({ lat: center.lat, lng: center.lng }); }}>
        {t.search[origin]}
      </button>
      {asking && <p role="status" className="hint">{t.asking}</p>}
      {search.step === "busy" && <p role="alert" className="notice">{t.busy}</p>}
      {search.step === "failed" && <p role="alert" className="notice">{t.failed}</p>}
      {answer && (
        <>
          <p role="status">{summary(answer, origin)}</p>
          {onShowPistes && answer.pistes.length > 0 && <button type="button" className="button button-quiet" onClick={onShowPistes}>{t.showPistes}</button>}
          {origin !== "center" && answer.areas.length > 0 && <p className="hint">{t.marker}</p>}
          {answer.areas.length > 0 && (
            <ul className="stack ski-list" aria-label={t.list}>
              {answer.areas.map((area) => {
                const name = area.name ?? t.unnamed;
                return (
                  <li key={`${area.type}-${area.id}`}>
                    <strong>{name}</strong> · {t.distance[origin](formatDistance(area.distanceKm * 1000))}
                    {" · "}{t.modified(modifiedDay(area.modified))}
                    <br />
                    <button type="button" className="button button-quiet" onClick={() => onShow(area)} aria-label={t.showLabel[prep](name)}>{t.show[prep]}</button>
                    {" "}<a href={`${OSM}/${area.type}/${area.id}`} target="_blank" rel="noopener">{t.osm}</a>
                  </li>
                );
              })}
            </ul>
          )}
          <ul className="limits" aria-label={t.limitsLabel}>
            {t.limits.map((limit) => <li key={limit}>{limit}</li>)}
            <li><a href={t.groomers.href} target="_blank" rel="noopener">{t.groomers.label}</a></li>
          </ul>
          <button type="button" className="button button-quiet" data-tone="danger" onClick={() => { ski.clear(); searchButton.current?.focus(); }}>{t.remove}</button>
        </>
      )}
      <p className="hint">{t.credit}</p>
    </>
  );
}
