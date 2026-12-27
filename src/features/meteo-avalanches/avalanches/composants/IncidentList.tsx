import { RECENT_MS, type NearIncident } from "@/features/meteo-avalanches/avalanches/logique/incidents";
import { observedTexts as t } from "@/shared/i18n/fr-avalanches-observees";

function Items({ incidents }: { incidents: NearIncident[] }) {
  return (
    <ul>
      {incidents.map((incident) => (
        <li key={incident.id}>
          {t.line(incident)}
          {incident.publishedAt !== null && <small> · {t.publishedOn(incident.publishedAt)}</small>}
          {" "}<a href={incident.url} rel="noopener">{t.record}</a>
        </li>
      ))}
    </ul>
  );
}

/** Les 7 derniers jours devant ; le reste de la saison replié, avec ses dates. */
export function IncidentList({ incidents, now }: { incidents: NearIncident[]; now: number }) {
  const recent = incidents.filter((incident) => now - incident.at <= RECENT_MS);
  const older = incidents.slice(recent.length);
  return (
    <>
      {recent.length > 0 ? <Items incidents={recent} /> : <p>{t.noneRecent}</p>}
      {older.length > 0 && (
        <details>
          <summary>{t.older(older.length)}</summary>
          <Items incidents={older} />
        </details>
      )}
    </>
  );
}
