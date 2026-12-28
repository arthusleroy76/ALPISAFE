"use client";

/** Chargé seulement à l'ouverture d'une fiche : la carte n'en porte pas le poids avant. */
import type { OsmHut } from "@/features/refuges/logique/opening";
import { sourceDay } from "@/features/itineraires/logique/routes";
import { frOuverture } from "@/shared/i18n/fr-refuges-ouverture";
import { frHours, frHoursLimit } from "@/shared/i18n/refuges/fr-hours";
import { writeOpeningHours } from "@/shared/i18n/refuges/opening-hours";
import type { OpenOpening } from "./useRefuges";

const hostOf = (url: string) => new URL(url).hostname;

/** États de refuges.info qu'une période déclarée ne doit pas faire oublier. */
const SHUT = /détruit|fermé|inutilisable/i;

function Declared({ osm, state }: { osm: OsmHut; state: string | null }) {
  const t = frOuverture.opening;
  const read = osm.openingHours === null ? null : writeOpeningHours(osm.openingHours, frHours, "fr");
  const modified = sourceDay(osm.modified);
  return (
    <>
      {osm.openingHours !== null && state !== null && SHUT.test(state) && <p role="alert" className="notice">{t.contradiction(state)}</p>}
      <p>
        {osm.openingHours === null ? t.unknown : (read ?? <q>{osm.openingHours}</q>)}
        <br />
        {t.reservation(osm.reservation)}
      </p>
      {read !== null && <p className="hint">{t.written(osm.openingHours!)}</p>}
      {osm.openingHours !== null && <p className="hint">{frHoursLimit}</p>}
      {osm.website && <p><a href={osm.website} target="_blank" rel="noopener noreferrer">{t.website(hostOf(osm.website))}</a></p>}
      {osm.reservationUrl && <p><a href={osm.reservationUrl} target="_blank" rel="noopener noreferrer">{t.booking(hostOf(osm.reservationUrl))}</a></p>}
      <p className="hint">
        {t.matched(osm.name)} {modified ? t.modified(modified) : t.noDate}{" "}
        <a href={`https://www.openstreetmap.org/${osm.type}/${osm.id}`} target="_blank" rel="noopener">{t.link}</a>
      </p>
    </>
  );
}

export default function RefugeOpening({ opening, state }: { opening: OpenOpening; state: string | null }) {
  const t = frOuverture.opening;
  return (
    <section className="stack" aria-labelledby="hut-opening">
      <h4 id="hut-opening">{t.title}</h4>
      {opening.step === "asking" && <p role="status" className="hint">{t.asking}</p>}
      {opening.step === "failed" && <p role="alert" className="notice">{t.failed}</p>}
      {opening.step === "found" && (opening.answer.match ? <Declared osm={opening.answer.match} state={state} /> : <p>{t.noMatch}</p>)}
      <p className="hint">{t.caveat}</p>
      <p className="hint">{t.credit} <a href="https://opendatacommons.org/licenses/odbl/1-0/" target="_blank" rel="noopener">ODbL</a>.</p>
    </section>
  );
}
