"use client";

import { trackOrderNotice } from "@/features/itineraires/logique/warning";
import { setOf } from "@/features/itineraires/logique/official-sets";
import type { SavedOuting } from "@/features/preparation-sorties/logique/sortie/saved";
import { historyUrlOf, isRouteSource, LICENCE_URLS, routeIdOf, type RouteSource } from "@/shared/validation/links";
import { isOld, sourceDay, isDatedLayer, modifiedLabel } from "@/features/itineraires/logique/routes";
import { routeWarning } from "@/features/itineraires/logique/warning";
import { fr } from "@/shared/i18n/fr";
import { pictoTexts } from "@/shared/i18n/fr-pictos";
import type { ParsedGpx } from "@/shared/gpx/types";
import { useTrack } from "./useTrack";

const t = fr.routes;
const licenceText = { c2c: t.licenceText, osm: t.licenceTextOsm, "osm-way": t.licenceTextOsm, ch: t.licenceTextSwiss, off: t.licenceTextOfficial };

function Links({ source, historyUrl, pageUrl, licenceUrl, attribution = t.attribution[source] }: { source: RouteSource; historyUrl: string; pageUrl: string; licenceUrl: string; attribution?: string }) {
  return (
    <p className="hint prep-links">
      <a href={historyUrl} target="_blank" rel="noopener">{attribution}</a>
      <a href={pageUrl} target="_blank" rel="noopener">{t.page[source]}</a>
      {licenceUrl && <a href={licenceUrl} target="_blank" rel="noopener">{licenceText[source]}</a>}
    </p>
  );
}

/** Une trace OpenStreetMap ou officielle jointe : les cotations camptocamp ont leur propre bloc, `RouteRatings`. */
function OtherTrack({ text, gpx }: { text: string; gpx?: ParsedGpx | null }) {
  const origin = useTrack(text, gpx)?.origin;
  if (!origin || origin.source === "c2c") return null;
  const day = sourceDay(origin.modified);
  const modified = day ? modifiedLabel(origin.source, origin.id, day) : t.noDate;
  const copied = sourceDay(origin.copied);
  return (
    <section className="risk-ratings" aria-labelledby="prep-route-source">
      <h2 id="prep-route-source">{origin.source === "off" ? t.relire.officialTitle : origin.source === "ch" ? t.relire.swissTitle : t.relire.osmTitle}</h2>
      {origin.grades.length > 0 && <p>{origin.grades.map((grade) => t.grade(grade.value, grade.scale)).join(" ; ")}</p>}
      {origin.source === "osm-way" && origin.grades.length > 0 && <p className="hint">{t.contributedGrade}</p>}
      <p className="hint">{routeWarning(origin.source)}</p>
      {trackOrderNotice(origin.source, origin.unordered) && <p className="notice notice-warn">{trackOrderNotice(origin.source, origin.unordered)}</p>}
      {origin.source === "off" && setOf(origin.id)?.dateNote && <p className="hint">{setOf(origin.id).dateNote}</p>}
      <p className="hint">
        {modified.charAt(0).toUpperCase() + modified.slice(1)}
        {isOld(origin.modified, new Date().getFullYear()) && <> (<strong className="pill">{t.old}</strong>)</>}
        {copied && `, ${pictoTexts.copied(copied)}`}.
        {day && isDatedLayer(origin.source) && ` ${t.notSurvey}`}
      </p>
      <Links source={origin.source} historyUrl={origin.licence.attributionUrl} pageUrl={origin.pageUrl} licenceUrl={origin.licence.url} attribution={origin.source === "off" ? origin.licence.name : undefined} />
    </section>
  );
}

/** La fiche gardée sans tracé : seuls le nom, la source et l'adresse de sa page sont sur l'appareil. */
function NoTrack({ name, source, url }: { name: string; source: RouteSource; url: string | null }) {
  const id = routeIdOf(source, url);
  return (
    <section className="risk-ratings" aria-labelledby="prep-route-source">
      <h2 id="prep-route-source">{t.relire.noTrackTitle}</h2>
      <p>{t.relire.noTrack(name)}</p>
      <p className="hint">{t.relire.noTrackDate}</p>
      {source === "c2c" && <p className="hint">{t.authorsOnPage}</p>}
      {id !== null && url ? (
        <Links source={source} historyUrl={historyUrlOf(source, id)} pageUrl={url} licenceUrl={LICENCE_URLS[source]} />
      ) : (
        <p className="hint">{t.attribution[source]}</p>
      )}
    </section>
  );
}

/** Sur Relire : d'où vient l'itinéraire gardé, quand le bloc des cotations camptocamp ne le dit pas. */
export function RouteSourceBlock({ outing, gpx }: { outing: SavedOuting; gpx?: ParsedGpx | null }) {
  if (outing.main) return <OtherTrack text={outing.main.text} gpx={gpx} />;
  const place = outing.prep?.place;
  if (place?.kind !== "itineraire" || !isRouteSource(place.source)) return null;
  return <NoTrack name={place.name} source={place.source} url={place.url} />;
}
