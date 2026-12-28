"use client";

/** Chargé seulement à l'ouverture de la ligne : la carte n'en porte pas le poids avant. */
import { More } from "@/ui/composants/More";
import { formatMoment } from "@/features/meteo-avalanches/meteo/logique/forecast";
import type { Segments } from "@/features/zones-protegees/logique/geometry";
import { SOURCE_IDS, areaOf, type TouchedZone, type ZoneKind } from "@/features/zones-protegees/logique/zones";
import { frZones as t } from "@/shared/i18n/fr-zones";
import type { SourceAnswer } from "@/features/zones-protegees/donnees/zones";
import type { Zones } from "./useZones";

type OnShow = (zone: TouchedZone) => void;

/** Couches qui donnent un statut, une règle ou une période : leur absence y est dite. */
const DECLARES: Partial<Record<ZoneKind, true>> = {
  tranquillite: true, "reserve-nationale": true, "perimetre-reserve": true, "reserve-corse": true, "coeur-parc": true, "reserve-integrale": true,
};

/** Ce que la source donne se lit sans geste ; la provenance et ce qu'elle ne donne pas sont repliés. */
function Declared({ zone, given }: { zone: TouchedZone; given: boolean }) {
  const fields = DECLARES[zone.kind] ? ([["status", zone.status], ["rule", zone.rule], ["period", zone.period]] as const) : ([["status", zone.status]] as const);
  return fields.filter(([, value]) => !!value === given && (given || DECLARES[zone.kind])).map(([field, value]) => <p key={field}>{t[field](value)}</p>);
}

function Details({ zone, name }: { zone: TouchedZone; name: string }) {
  const vorarlberg = zone.kind === "quietude-vorarlberg";
  const spanish = zone.kind.startsWith("es-");
  return (
    <details>
      <summary aria-label={t.detailsLabel(name)}>{t.details}</summary>
      <Declared zone={zone} given={false} />
      {zone.note && <p>{vorarlberg ? t.decision(zone.note) : t.note(zone.note)}</p>}
      <p>{t.origin(zone.kind)}</p>
      {zone.kind !== "avis-tir" && <p>{t.date(zone.date)}</p>}
      {zone.community && <p>{t.community(zone.community)}</p>}
      {spanish && <p>{t.outline}</p>}
      {zone.prepared && zone.tolerance !== undefined && <p>{t.simplified(zone.tolerance, zone.prepared)}</p>}
      {zone.declared && <p>{t.declared(zone.declared)}</p>}
      {vorarlberg && <p><a href="https://creativecommons.org/licenses/by/4.0/deed.fr" target="_blank" rel="noopener">{t.vorarlbergLicence}</a></p>}
      {spanish && <p><a href="https://creativecommons.org/licenses/by/4.0/deed.fr" target="_blank" rel="noopener">{t.spanishLicence}</a></p>}
    </details>
  );
}

function Item({ zone, readAt, onShow }: { zone: TouchedZone; readAt: string; onShow: OnShow }) {
  const name = zone.name ?? t.unnamed;
  return (
    <li>
      <p><strong>{name}</strong> · {t.kind(zone.kind, zone.canton)}</p>
      {zone.kind === "quietude-vorarlberg" ? <p>{t.periodAsWritten(zone.period)}</p> : <Declared zone={zone} given />}
      {zone.shots && (
        <>
          <p>{t.shots(zone.shots)}</p>
          {zone.until && <p>{t.publishedUntil(zone.until)}</p>}
          <p>{t.shotsRead(readAt)}</p>
          {zone.phone && <p>{t.phone} : <a className="zone-tel" href={`tel:${zone.phone.replace(/[^+\d]/g, "")}`}>{zone.phone}</a></p>}
        </>
      )}
      {zone.kind.startsWith("es-") && <p>{t.noAccessRule}</p>}
      <Details zone={zone} name={name} />
      <div className="row">
        <button type="button" className="button button-quiet" onClick={() => onShow(zone)} aria-label={t.showLabel(name)}>{t.show}</button>
        <a href={zone.link} target="_blank" rel="noopener">{t.link(zone.kind, !!zone.declared)}</a>
      </div>
    </li>
  );
}

type Props = {
  zones: Zones; segments: Segments; onShow: OnShow;
  /** Présent quand un repère est posé sur la carte. */
  onUnmark?: () => void;
};

export default function ZonesSection({ zones, segments, onShow, onUnmark }: Props) {
  const { search, find } = zones;
  // La réponse d'un autre tracé ne vaut plus.
  const shown = search.step !== "idle" && search.segments === segments ? search : { step: "idle" as const };
  const answers = shown.step === "found" ? SOURCE_IDS.map((id) => ({ id, ...shown.answer[id] })) : [];
  const items = answers.flatMap((source) => source.zones);
  const named = (status: SourceAnswer["status"]) => answers.filter((source) => source.status === status).map((source) => t.source(source.id)).join(" ; ");
  const [read, failed, off] = [named("ok"), named("failed"), named("off")];
  // Un pays n'est dit hors rectangle que si aucune de ses couches n'a été demandée.
  const outside = [...new Set(answers.filter((source) => source.status === "outside").map((source) => t.area[areaOf(source.id)]))].join(", ");
  const hidden = answers.some((source) => source.hidden);
  const readAt = shown.step === "found" ? formatMoment(shown.askedAt / 1000, Intl.DateTimeFormat().resolvedOptions().timeZone) : "";
  return (
    <>
      <p className="hint">{t.intro} <More>{t.sent}</More></p>
      <button type="button" className="button" disabled={shown.step === "asking"} onClick={() => void find(segments)}>{t.search}</button>
      {shown.step === "asking" && <p role="status" className="hint">{t.asking}</p>}
      {shown.step === "failed" && <p role="alert" className="notice">{t.unloaded}</p>}
      {shown.step === "found" && (
        <>
          {failed && <p role="alert" className="notice">{t.failed(failed)}</p>}
          {hidden && <p role="alert" className="notice">{t.hidden}</p>}
          {items.length > 0 ? (
            <>
              <p role="status">{t.found(items.length)}</p>
              <p>{t.indicative}</p>
              <ul className="parking-list" aria-label={t.list}>
                {items.map((zone) => <Item key={zone.id} zone={zone} readAt={readAt} onShow={onShow} />)}
              </ul>
            </>
          ) : (
            /* Avec une zone non affichable touchée, les couches lues sont nommées sans dire « aucun contour ». */
            read && <p role="status">{hidden ? t.read(read) : t.none(read)}</p>
          )}
          {off && <p className="hint">{t.off(off)}</p>}
          {outside && <p className="hint">{t.outside(outside)}</p>}
          <p className="hint">{t.asked(readAt)}</p>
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
