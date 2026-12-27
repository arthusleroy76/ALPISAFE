import { describeReading, formatFlow, formatHeight, stationPageUrl, type HydroAnswer, type HydroReading } from "@/features/debits-et-glace/logique/hydro";
import { formatMoment } from "@/features/meteo-avalanches/meteo/logique/forecast";
import { frConditions } from "@/shared/i18n/fr-conditions";

const t = frConditions.hydro;
const ZONE = "Europe/Paris";

function Reading({ kind, reading, format, missing, nowSeconds }: { kind: string; reading: HydroReading | null; format: (value: number) => string; missing: string; nowSeconds: number }) {
  const age = describeReading(reading, nowSeconds);
  if (!reading || age === "none") return <span>{missing}</span>;
  if (age === "expired") return <span className="notice notice-warn">{t.expired}</span>;
  return (
    <>
      <span>{t.reading(kind, format(reading.value), formatMoment(reading.measuredAt, ZONE), reading.method)}</span>
      {age === "old" && <span className="notice notice-warn">{t.old}</span>}
    </>
  );
}

/** Les stations d'une réponse du relais : valeur, date et heure de la mesure, source ; rien n'est qualifié ni complété. */
export function HydroResult({ answer, askedAt }: { answer: HydroAnswer; askedAt: number }) {
  const nowSeconds = askedAt / 1000;
  if (answer.status === "out") {
    return (
      <div className="stack" data-testid="hydro-out">
        <p className="notice">{t.out}</p>
        <p className="hint">{t.outSwitzerland}</p>
        <p><a href="https://www.hydrodaten.admin.ch/fr/seen-und-fluesse" target="_blank" rel="noopener noreferrer">{t.outLink}</a></p>
      </div>
    );
  }
  if (answer.status === "none") return <p className="notice" data-testid="hydro-none">{t.none(answer.radiusKm)}</p>;
  if (answer.status === "failed") return <p role="alert" className="notice notice-warn" data-testid="hydro-failed">{t.failed}</p>;
  return (
    <div className="stack" data-testid="hydro-list">
      <h4>{t.list}</h4>
      <ul className="forecast-models">
        {answer.stations.map((station) => (
          <li key={station.code}>
            <strong>{station.label}</strong>
            <span>{t.place((Math.round(station.distanceKm * 10) / 10).toLocaleString("fr-FR"), station.river)}</span>
            <Reading kind={t.heightKind} reading={station.height} format={(v) => formatHeight(v)} missing={t.missingHeight} nowSeconds={nowSeconds} />
            <Reading kind={t.flowKind} reading={station.flow} format={(v) => formatFlow(v)} missing={t.missingFlow} nowSeconds={nowSeconds} />
            {station.influenceNote && <span className="hint">{t.influence(station.influenceNote)}</span>}
            <a href={stationPageUrl(station.code)} target="_blank" rel="noopener noreferrer" aria-label={t.officialLabel(station.label)}>{t.officialLink}</a>
          </li>
        ))}
      </ul>
      <p className="hint">{t.asked(formatMoment(answer.receivedAt / 1000, ZONE))}</p>
    </div>
  );
}
