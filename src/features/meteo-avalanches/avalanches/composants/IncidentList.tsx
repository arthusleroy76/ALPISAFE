import { INCIDENT_REGIONS, incidentsSince, RECENT_MS, type NearIncident } from "@/features/meteo-avalanches/avalanches/logique/incidents";
import { observedTexts as t } from "@/shared/i18n/fr-avalanches-observees";

function Items({ incidents, withRegion }: { incidents: NearIncident[]; withRegion: boolean }) {
  return (
    <ul>
      {incidents.map((incident) => (
        <li key={incident.id}>
          {withRegion && `${INCIDENT_REGIONS[incident.region].area} : `}{t.line(incident)}
          {incident.publishedAt !== null && <small> · {t.publishedOn(incident.publishedAt)}</small>}
          {" "}<a href={incident.url} rel="noopener">{t.record}</a>
        </li>
      ))}
    </ul>
  );
}

/** Les 7 derniers jours devant ; le reste de la saison replié, avec ses dates. `partial` : une région n’a pas été lue, rien n’est dit « absent ». */
export function IncidentList({ incidents, now, partial, withRegion }: { incidents: NearIncident[]; now: number; partial: boolean; withRegion: boolean }) {
  const recent = incidents.filter((incident) => now - incident.at <= RECENT_MS);
  const older = incidents.slice(recent.length);
  return (
    <>
      {recent.length > 0 ? <Items incidents={recent} withRegion={withRegion} /> : !partial && <p>{t.noneRecent}</p>}
      {older.length > 0 && (
        <details className="incident-older">
          <summary>{t.older(older.length, incidentsSince(now))}</summary>
          <Items incidents={older} withRegion={withRegion} />
        </details>
      )}
    </>
  );
}
