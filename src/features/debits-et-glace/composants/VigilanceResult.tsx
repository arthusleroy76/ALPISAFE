import { bulletinAge, outingCoverage, validUntil, type NearSection, type VigilanceAnswer } from "@/features/debits-et-glace/logique/vigilance";
import { formatMoment } from "@/features/meteo-avalanches/meteo/logique/forecast";
import type { PassageInput } from "@/features/meteo-avalanches/meteo/logique/passage";
import { frConditions } from "@/shared/i18n/fr-conditions";

const t = frConditions.vigilance;

type Props = { answer: VigilanceAnswer; askedAt: number; outing?: PassageInput };

/** Niveau en mots, sans pastille de couleur ; caché après 24 h ou quand le départ de la sortie tombe hors de la validité. */
export function VigilanceResult({ answer, askedAt, outing }: Props) {
  if (answer.status === "out") return null;
  if (answer.status === "failed") return <p role="alert" className="notice notice-warn" data-testid="vigilance-failed">{t.failed}</p>;
  const moment = formatMoment(answer.publishedAt, "Europe/Paris");
  const age = bulletinAge(answer.publishedAt, askedAt / 1000);
  const until = formatMoment(validUntil(answer.publishedAt), "Europe/Paris");
  const coverage = outingCoverage(answer.publishedAt, outing);

  const line = ({ name, level, distanceKm }: NearSection) => {
    const km = (Math.round(distanceKm * 10) / 10).toLocaleString("fr-FR");
    if (age === "expired") return <p className="notice">{t.expired(name, km, moment)}</p>;
    if (coverage !== "covered") return <p className="notice">{(coverage === "unknown" ? t.startMissing : t.notCovered)(name, km, moment, until)}</p>;
    const raised = level !== null && level > 1;
    return (
      <>
        <p className={raised ? "notice notice-warn" : undefined}>{t.line(name, km, level === null ? t.unknownLevel : t.levels[level], moment, until)}</p>
        {(level === 2 || level === 3 || level === 4) && <p className="hint">{t.definitions[level]}</p>}
      </>
    );
  };

  return (
    <div className="stack" data-testid="vigilance-result">
      <h4>{t.title}</h4>
      {answer.status === "none" ? (
        <p className="notice">{t.none(answer.radiusKm, moment)}</p>
      ) : (
        <>
          {answer.sections.map((section) => <div className="stack" key={section.code}>{line(section)}</div>)}
          {outing?.severalDays && outing.date && coverage === "covered" && age !== "expired" && <p className="notice">{t.severalDays(until)}</p>}
          {age === "old" && <p className="notice notice-warn">{t.old}</p>}
          <p>{t.scope}</p>
        </>
      )}
      <p className="hint">{t.credit(moment)}</p>
    </div>
  );
}
