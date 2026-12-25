"use client";

/** Chargé seulement à l'ouverture de la ligne : la carte n'en porte pas le poids avant. */
import { More } from "@/ui/composants/More";
import { formatMoment } from "@/features/meteo-avalanches/meteo/logique/forecast";
import type { Segments } from "@/features/zones-protegees/logique/geometry";
import type { TouchedZone } from "@/features/zones-protegees/logique/zones";
import { frZones as t } from "@/shared/i18n/fr-zones";
import type { SourceAnswer } from "@/features/zones-protegees/donnees/zones";
import type { Zones } from "./useZones";

type Country = "fr" | "ch";
type OnShow = (zone: TouchedZone) => void;

function Item({ zone, country, onShow }: { zone: TouchedZone; country: Country; onShow: OnShow }) {
  const name = zone.name ?? t.unnamed;
  return (
    <li>
      <p><strong>{name}</strong> · {t.kind(zone.kind, zone.canton)}</p>
      <p>{t.status(zone.status)}</p>
      <p>{t.rule(zone.rule)}</p>
      <p>{t.period(zone.period)}</p>
      {zone.note && <p>{t.note(zone.note)}</p>}
      <div className="row">
        <button type="button" className="button button-quiet" onClick={() => onShow(zone)} aria-label={t.showLabel(name)}>{t.show}</button>
        <a href={zone.link} target="_blank" rel="noopener">{t.link[country]}</a>
      </div>
    </li>
  );
}

const problem = (country: Country, { status }: SourceAnswer) =>
  status === "ok" ? null : <p key={country} role={status === "failed" ? "alert" : undefined} className={status === "failed" ? "notice" : "hint"}>{t[status](t.country[country])}</p>;

type Props = {
  zones: Zones; segments: Segments; onShow: OnShow;
  /** Présent quand un repère est posé sur la carte. */
  onUnmark?: () => void;
};

export default function ZonesSection({ zones, segments, onShow, onUnmark }: Props) {
  const { search, find } = zones;
  // La réponse d'un autre tracé ne vaut plus.
  const shown = search.step !== "idle" && search.segments === segments ? search : { step: "idle" as const };
  const sources = shown.step === "found" ? ([["fr", shown.answer.fr], ["ch", shown.answer.ch]] as const) : [];
  const items = sources.flatMap(([country, source]) => source.zones.map((zone) => ({ country, zone })));
  const read = sources.some(([, source]) => source.status === "ok");
  const hidden = sources.some(([, source]) => source.hidden);
  const missing = sources.some(([, source]) => source.status === "failed");
  return (
    <>
      <p className="hint">{t.intro} <More>{t.sent}</More></p>
      <button type="button" className="button" disabled={shown.step === "asking"} onClick={() => void find(segments)}>{t.search}</button>
      {shown.step === "asking" && <p role="status" className="hint">{t.asking}</p>}
      {shown.step === "failed" && <p role="alert" className="notice">{t.unloaded}</p>}
      {shown.step === "found" && (
        <>
          {sources.map(([country, source]) => problem(country, source))}
          {hidden && <p role="alert" className="notice">{t.hidden}</p>}
          {read && (items.length > 0 || !hidden) && <p role="status">{items.length > 0 ? t.found(items.length) : missing ? t.noneHere : t.none}</p>}
          {items.length > 0 && (
            <ul className="parking-list" aria-label={t.list}>
              {items.map(({ country, zone }) => <Item key={zone.id} zone={zone} country={country} onShow={onShow} />)}
            </ul>
          )}
          <p className="hint">{t.asked(formatMoment(shown.askedAt / 1000, Intl.DateTimeFormat().resolvedOptions().timeZone))}</p>
        </>
      )}
      {onUnmark && <button type="button" className="button button-quiet" onClick={onUnmark}>{t.unmark}</button>}
      <ul className="limits" aria-label={t.limitsTitle}>
        {t.limits.map((limit) => <li key={limit}>{limit}</li>)}
      </ul>
      <p><a href="https://map.geo.admin.ch/?lang=fr&layers=ch.bafu.wrz-wildruhezonen_portal" target="_blank" rel="noopener">{t.swissMap}</a></p>
      <p><a href="https://biodiv-sports.fr" target="_blank" rel="noopener">{t.biodiv}</a></p>
      <p className="hint">{t.credit}</p>
    </>
  );
}
