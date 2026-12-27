import { AltitudeBand } from "@/features/meteo-avalanches/avalanches/composants/AltitudeBand";
import { DangerIcon } from "@/features/meteo-avalanches/avalanches/composants/DangerIcon";
import { RiskIcon } from "@/ui/composants/RiskIcon";
import { OFFICIAL_BRA } from "@/features/meteo-avalanches/avalanches/logique/bra";
import { OFFICIAL_BULLETIN as OFFICIAL_EUREGIO } from "@/features/meteo-avalanches/avalanches/logique/caaml";
import { LEVELS } from "@/features/meteo-avalanches/avalanches/logique/common";
import { OFFICIAL_BULLETIN as OFFICIAL_SLF } from "@/features/meteo-avalanches/avalanches/logique/slf";
import { BULLETIN_ZONES, bulletinStanding, type BulletinExtract, type BulletinService, type ExtractRating } from "@/features/preparation-sorties/logique/parcours/bulletin";
import type { Review } from "@/features/preparation-sorties/logique/parcours/review";
import { longDate } from "@/features/meteo-avalanches/meteo/logique/briefing";
import { fr } from "@/shared/i18n/fr";

const t = fr.prepare.review.bulletin;
const LINKS: Record<BulletinService, string> = { slf: OFFICIAL_SLF, euregio: OFFICIAL_EUREGIO, france: OFFICIAL_BRA };

/** L'heure locale du massif, nommée après la date. */
const momentIn = (service: BulletinService) => {
  const format = new Intl.DateTimeFormat("fr-FR", { timeZone: BULLETIN_ZONES[service], weekday: "short", day: "numeric", month: "long", hour: "2-digit", minute: "2-digit" });
  return (at: number) => format.format(at).replace(":", "\u00a0h\u00a0").replace(/ 1 /, " 1er ");
};

const degree = ({ level, word, subdivision }: ExtractRating) => (level === null ? word || t.noDegree : t.degree(level, subdivision, word));
const wordOf = (level: number) => Object.values(LEVELS).find((known) => known.level === level)!.word;

function Content({ extract }: { extract: BulletinExtract }) {
  // Le plus élevé d'abord, comme à l'étape Conditions ; ailleurs, l'ordre du service suit ses périodes.
  const ratings = extract.service === "france" ? [...extract.ratings].sort((a, b) => (b.level ?? 0) - (a.level ?? 0)) : extract.ratings;
  return (
    <>
      {extract.warning && <p><strong>{t.warning(extract.warning)}</strong></p>}
      {ratings.length === 0 && <p><strong>{t.noDegree}</strong></p>}
      {ratings.map((rating, i) => (
        <p key={i} className="danger-level">
          <DangerIcon level={rating.level} />
          <span>
            <strong>{degree(rating)}</strong>
            {rating.elevation && <small>{rating.elevation}</small>}
            {t.periods[rating.period] && <small>{t.periods[rating.period]}</small>}
            {rating.evolution !== null && <small>{t.evolution(rating.evolution, wordOf(rating.evolution))}</small>}
          </span>
          <AltitudeBand elevation={rating.elevation} />
        </p>
      ))}
      {extract.problems.length > 0 && (
        <ul className="avalanche-problems">
          {extract.problems.map((problem, i) => (
            <li key={i}>
              <strong><RiskIcon name={problem.type} />{problem.label}</strong>
              {t.periods[problem.period] && <span>{t.periods[problem.period]}</span>}
              <span><AltitudeBand elevation={problem.elevation} />{t.altitudes(problem.elevation)}</span>
              <span>{t.aspects(problem.aspects)}</span>
            </li>
          ))}
        </ul>
      )}
      {extract.service === "france" && <p>{t.dangerous(extract.aspects)}</p>}
    </>
  );
}

function Extract({ extract, date, now, done }: { extract: BulletinExtract; date: string; now: number; done: boolean }) {
  const { service, publishedAt, validFrom, validTo } = extract;
  const time = momentIn(service);
  const moment = (at: number) => `${time(at)}, ${t.zones[service]}`;
  const { state, covers } = bulletinStanding(extract, date, now);
  const validity = validFrom === null ? t.until(moment(validTo)) : t.from(time(validFrom), moment(validTo));
  return (
    <div className="prep-extract">
      <h3>{t.services[service]}</h3>
      {state === "expire" && <p className="notice notice-warn">{(done ? t.expiredDone : t.expired)(moment(validTo))}</p>}
      {state === "a-venir" && <p className="notice notice-warn">{t.upcoming}</p>}
      {covers === false && <p className="notice notice-warn">{(done ? t.notCoveredDone : t.notCovered)(longDate(date))}</p>}
      <dl>
        <div><dt>{service === "france" ? t.massif : t.zone}</dt><dd>{extract.zone || t.noZone}</dd></div>
        <div><dt>{t.published}</dt><dd>{publishedAt === null ? t.unknown : moment(publishedAt)}</dd></div>
        <div><dt>{t.validity}</dt><dd>{validity}</dd></div>
        <div><dt>{t.read}</dt><dd>{moment(extract.readAt)}</dd></div>
      </dl>
      {state !== "expire" && <Content extract={extract} />}
      <p className="hint">{service === "euregio" ? `Source : ${extract.authors.join(" et ") || t.services.euregio}, avalanche.report, ${t.credits.euregio}.` : t.credits[service]}</p>
      <p className="hint">{t.full} <a href={LINKS[service]} rel="noopener">{LINKS[service]}</a></p>
    </div>
  );
}

/** Les extraits gardés, les mêmes en ligne, hors ligne et sur papier. AlpiSafe n'en tire ni avis ni résumé. */
export function ReviewBulletins({ bulletins: { shown, elsewhere }, date, now, done }: { bulletins: Review["bulletins"]; date: string; now: number; done: boolean }) {
  return (
    <section className="prep-part" aria-labelledby="prep-bulletin">
      <h2 id="prep-bulletin">{t.title}</h2>
      <div className="prep-extracts">
        {elsewhere && <p className="notice notice-warn">{done ? t.elsewhereDone : t.elsewhere}</p>}
        {!elsewhere && shown.length === 0 && <p>{done ? t.noneDone : t.none}</p>}
        {shown.map((extract) => <Extract key={extract.service} extract={extract} date={date} now={now} done={done} />)}
        {shown.length > 0 && <p className="hint">{t.extract}</p>}
      </div>
    </section>
  );
}
