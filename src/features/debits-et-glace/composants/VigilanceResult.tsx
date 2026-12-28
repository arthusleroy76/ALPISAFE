import { bulletinAge, coversDay, type NearSection, type VigilanceAnswer } from "@/features/debits-et-glace/logique/vigilance";
import { formatMoment } from "@/features/meteo-avalanches/meteo/logique/forecast";
import { frConditions } from "@/shared/i18n/fr-conditions";

const t = frConditions.vigilance;

type Props = { answer: VigilanceAnswer; askedAt: number; day?: string };

/** Niveau en mots, sans pastille de couleur ; caché après 24 h ou quand la sortie tombe après la validité du bulletin. */
export function VigilanceResult({ answer, askedAt, day }: Props) {
  if (answer.status === "out") return null;
  if (answer.status === "failed") return <p role="alert" className="notice notice-warn" data-testid="vigilance-failed">{t.failed}</p>;
  const moment = formatMoment(answer.publishedAt, "Europe/Paris");
  const age = bulletinAge(answer.publishedAt, askedAt / 1000);
  const covered = coversDay(answer.publishedAt, day);

  const line = ({ name, level, distanceKm }: NearSection) => {
    const km = (Math.round(distanceKm * 10) / 10).toLocaleString("fr-FR");
    if (age === "expired") return <p className="notice">{t.expired(name, km, moment)}</p>;
    if (!covered) return <p className="notice">{t.notCovered(name, km, moment)}</p>;
    const raised = level !== null && level > 1;
    return (
      <>
        <p className={raised ? "notice notice-warn" : undefined}>{t.line(name, km, level === null ? t.unknownLevel : t.levels[level], moment)}</p>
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
          {age === "old" && <p className="notice notice-warn">{t.old}</p>}
          <p>{t.scope}</p>
        </>
      )}
      <p className="hint">{t.credit(moment)}</p>
    </div>
  );
}
