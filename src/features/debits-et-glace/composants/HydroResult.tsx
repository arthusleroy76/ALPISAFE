import type { Country } from "@/features/debits-et-glace/logique/countries";
import { describeReading, formatFlow, formatHeight, stationPageUrl, type HydroAnswer, type HydroReading, type HydroStationReading } from "@/features/debits-et-glace/logique/hydro";
import { parisDay } from "@/features/debits-et-glace/logique/vigilance";
import { formatMoment } from "@/features/meteo-avalanches/meteo/logique/forecast";
import type { PassageInput } from "@/features/meteo-avalanches/meteo/logique/passage";
import { frConditions } from "@/shared/i18n/fr-conditions";

const t = frConditions.hydro;
const ZONE = "Europe/Paris";

export type CountryAnswer = { country: Country; answer: HydroAnswer };

function Reading({ kind, reading, format, nowSeconds }: { kind: string; reading: HydroReading; format: (value: number) => string; nowSeconds: number }) {
  const age = describeReading(reading, nowSeconds);
  if (age === "expired") return <span className="notice notice-warn">{t.expired(kind)}</span>;
  return (
    <>
      <span>{t.reading(kind, format(reading.value), formatMoment(reading.measuredAt, ZONE), reading.method)}</span>
      {age === "old" && <span className="notice notice-warn">{t.old}</span>}
    </>
  );
}

function Station({ country, station, nowSeconds }: { country: Country; station: HydroStationReading; nowSeconds: number }) {
  // En France, une grandeur absente se dit ; ailleurs, chaque source ne publie que ce que la station mesure.
  const missing = (text: string) => (country === "fr" ? <span>{text}</span> : null);
  const href = country === "fr" ? stationPageUrl(station.code) : station.url;
  const linkText = country === "it-bz" ? t.countries["it-bz"].siteLabel : t.officialLink;
  return (
    <li>
      <strong>{station.label}</strong>
      <span>{t.place((Math.round(station.distanceKm * 10) / 10).toLocaleString("fr-FR"), station.river)}</span>
      {station.height
        ? <Reading kind={country === "fr" ? t.heightKind : t.gaugeKind} reading={station.height} format={formatHeight} nowSeconds={nowSeconds} />
        : missing(t.missingHeight)}
      {station.flow ? <Reading kind={t.flowKind} reading={station.flow} format={formatFlow} nowSeconds={nowSeconds} /> : missing(t.missingFlow)}
      {station.unverified && <span>{t.unverifiedUnit}</span>}
      {station.influenceNote && <span className="hint">{t.influence(station.influenceNote)}</span>}
      {href && <a className="button button-quiet" href={href} target="_blank" rel="noopener noreferrer" aria-label={country === "fr" ? t.officialLabel(station.label) : `${linkText} : ${station.label}`}>{linkText}</a>}
    </li>
  );
}

function OfficialSite({ country }: { country: Country }) {
  const { site, siteLabel } = t.countries[country];
  return <p><a className="button button-quiet water-site" href={site} target="_blank" rel="noopener noreferrer">{siteLabel}</a></p>;
}

/** La réponse d'un pays : ses stations avec sa source et sa licence, ou ce qui a été cherché, ou sa panne. Rien n'est qualifié ni complété. */
function CountryResult({ country, answer, nowSeconds }: CountryAnswer & { nowSeconds: number }) {
  const { name, source, from } = t.countries[country];
  const flowOnly = country === "ch" && <p className="hint">{t.swissFlowOnly}</p>;
  if (answer.status === "out") return null;
  if (answer.status === "none") {
    return <div className="stack" data-testid={`hydro-none-${country}`}><p className="notice">{t.none(source, answer.radiusKm)}</p>{flowOnly}<OfficialSite country={country} /></div>;
  }
  if (answer.status === "failed") {
    return <div className="stack" data-testid={`hydro-failed-${country}`}><p role="alert" className="notice notice-warn">{t.failed(from)}</p>{flowOnly}<OfficialSite country={country} /></div>;
  }
  const creditLink = country === "ch" || country === "at" ? t.creditLinks[country] : null;
  // En Suisse, la hauteur n'est jamais montrée (débit seul, déjà dit par `swissFlowOnly`) : seul un débit manquant compte ici.
  const missingAbroad = country === "ch" ? answer.stations.some((station) => !station.flow) : country !== "fr" && answer.stations.some((station) => !station.height || !station.flow);
  return (
    <div className="stack" data-testid={`hydro-list-${country}`}>
      <h4>{t.listTitle(name)}</h4>
      {flowOnly}
      {missingAbroad && <p className="hint">{t.missingAbroad}</p>}
      <ul className="forecast-models">
        {answer.stations.map((station) => <Station key={station.code} country={country} station={station} nowSeconds={nowSeconds} />)}
      </ul>
      {answer.stations.some((station) => station.tyrol) && (
        <p className="hint">
          {t.tyrol} <a href="https://www.tirol.gv.at/umwelt/wasserwirtschaft/wasserkreislauf/hochwasserinformation" target="_blank" rel="noopener noreferrer">{t.tyrolLink}</a>
        </p>
      )}
      <p className="hint">{t.asked(formatMoment(answer.receivedAt / 1000, ZONE))}</p>
      <p className="hint">
        {t.credits[country]}
        {creditLink && <> <a href={creditLink.href} target="_blank" rel="noopener noreferrer">{creditLink.label}</a></>}
      </p>
    </div>
  );
}

/** `closed` : les pays proches dont la source est coupée sur ce site. `nowhere` : aucun pays couvert n'est proche. */
export function HydroResult({ answers, closed, nowhere, askedAt, outing }: { answers: CountryAnswer[]; closed: Country[]; nowhere: boolean; askedAt: number; outing?: PassageInput }) {
  if (nowhere) return <p className="notice" data-testid="hydro-out">{t.out}</p>;
  const measuredBefore = outing !== undefined && outing.date > parisDay(askedAt / 1000) && answers.some(({ answer }) => answer.status === "ok");
  return (
    <div className="stack" data-testid="hydro-list">
      {measuredBefore && <p className="notice">{t.measuredBefore}</p>}
      {closed.map((country) => (
        <div className="stack" data-testid={`hydro-closed-${country}`} key={country}>
          <p className="notice">{t.closed(t.countries[country].name)}</p>
          <OfficialSite country={country} />
        </div>
      ))}
      {answers.map((entry) => <CountryResult key={entry.country} {...entry} nowSeconds={askedAt / 1000} />)}
    </div>
  );
}
