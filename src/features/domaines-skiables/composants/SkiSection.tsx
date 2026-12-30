"use client";

import { More } from "@/ui/composants/More";
import type { SkiArea } from "@/features/domaines-skiables/logique/areas";
import { formatDistance } from "@/shared/trace/format";
import type { Ski } from "./useSki";

const OSM = "https://www.openstreetmap.org";
const pistesCount = (n: number) => (n === 0 ? "aucune piste de ski alpin dessinée" : n === 1 ? "1 piste de ski alpin" : `${n} pistes de ski alpin`);
const DAY = new Intl.DateTimeFormat("fr-FR", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
/** « 6 novembre 2020 », `null` pour une date absente. */
const modifiedDay = (date: string | null) => (date ? DAY.format(new Date(`${date}T00:00:00Z`)) : null);

/** Domaines skiables d'OpenStreetMap autour du centre de la carte, à la demande. */
export function SkiSection({ ski, center, onShow }: { ski: Ski; center: { lat: number; lng: number }; onShow: (area: SkiArea) => void }) {
  const { search } = ski;
  return (
    <>
      <p className="hint">
        Domaines et pistes de ski alpin dessinés dans OpenStreetMap, dans un rectangle de 10 km autour du centre de la carte.
        {" "}<More>Quand tu lances la recherche, ce rectangle part chez Overpass (le service qui lit OpenStreetMap), jamais ta trace. Le relais d’AlpiSafe garde la réponse 15 minutes ; rien d’autre n’est gardé après la page.</More>
      </p>
      <button type="button" className="button" disabled={search.step === "asking"} onClick={() => void ski.find({ lat: center.lat, lng: center.lng })}>
        Chercher autour du centre de la carte
      </button>
      {search.step === "asking" && <p role="status" className="hint">Demande à Overpass…</p>}
      {search.step === "busy" && <p role="alert" className="notice">Overpass est occupé. Réessaie dans une minute.</p>}
      {search.step === "failed" && <p role="alert" className="notice">Overpass n’a pas répondu, ou sa réponse est illisible. Réessaie plus tard.</p>}
      {search.step === "found" && (
        <>
          <p role="status">
            {search.list.answer.areas.length === 0
              ? "Aucun domaine skiable dessiné dans OpenStreetMap ici. Ça ne veut pas dire qu’il n’y en a pas."
              : `${search.list.answer.areas.length} domaine${search.list.answer.areas.length > 1 ? "s" : ""} trouvé${search.list.answer.areas.length > 1 ? "s" : ""}`}
            {" · "}{pistesCount(search.list.answer.pistes.length)}{search.list.answer.pistes.length > 0 && ", en tirets sur la carte"}.
          </p>
          {search.list.answer.areas.length > 0 && (
            <ul className="stack" aria-label="Domaines trouvés">
              {search.list.answer.areas.map((area) => {
                const name = area.name ?? "Domaine sans nom";
                const modified = modifiedDay(area.modified);
                return (
                  <li key={`${area.type}-${area.id}`}>
                    <strong>{name}</strong> · son centre à {formatDistance(area.distanceKm * 1000)} du centre de la carte
                    {" · "}{modified ? `objet modifié le ${modified}` : "date de modification inconnue"}
                    <br />
                    <button type="button" className="button button-quiet" onClick={() => onShow(area)} aria-label={`Montrer ${name} sur la carte`}>Montrer sur la carte</button>
                    {" "}<a href={`${OSM}/${area.type}/${area.id}`} target="_blank" rel="noopener">Voir dans OpenStreetMap</a>
                  </li>
                );
              })}
            </ul>
          )}
          <ul className="limits" aria-label="Ce que ces données ne disent pas">
            <li>Ni l’ouverture, ni l’enneigement, ni le damage : ce sont des tracés dessinés par des contributeurs, parfois anciens ou incomplets.</li>
            <li>Hors des pistes balisées et ouvertes, le domaine n’est ni sécurisé ni contrôlé.</li>
            <li>La difficulté des pistes n’est pas reprise : sa couleur ne dit rien des conditions du jour.</li>
          </ul>
          <button type="button" className="button button-quiet" data-tone="danger" onClick={ski.clear}>Retirer les pistes de la carte</button>
        </>
      )}
      <p className="hint">© les contributeurs d’OpenStreetMap, ODbL.</p>
    </>
  );
}
