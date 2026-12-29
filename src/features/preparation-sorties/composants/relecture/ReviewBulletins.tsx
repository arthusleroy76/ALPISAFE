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
import { OFFICIAL_AINEVA, OFFICIAL_ARAN } from "@/features/meteo-avalanches/avalanches/logique/aineva";
import { fr } from "@/shared/i18n/fr";
import { startSentence, zoneLabel, zoneShare, type KeptZone, type ZoneArea } from "@/features/preparation-sorties/logique/parcours/zones";
import { keptBulletinTexts as kept, zoneTexts as z } from "@/shared/i18n/fr-point-haut";
import { formatDistance } from "@/shared/trace/format";

const t = fr.prepare.review.bulletin;
const SERVICES: Record<BulletinService, string> = { ...t.services, ...kept.services };
const ZONES: Record<BulletinService, string> = { ...t.zones, ...kept.zones };
const LINKS: Record<BulletinService, string> = { slf: OFFICIAL_SLF, euregio: OFFICIAL_EUREGIO, france: OFFICIAL_BRA, aineva: OFFICIAL_AINEVA, aran: OFFICIAL_ARAN };

function creditOf({ service, authors }: BulletinExtract) {
  if (service === "euregio") return `Source : ${authors.join(" et ") || t.services.euregio}, avalanche.report, ${t.credits.euregio}.`;
  if (service === "aineva") return kept.credits.aineva(authors.join(" et "));
  return service === "aran" ? kept.credits.aran : t.credits[service];
}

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

type Heading = "h3" | "h4";
type ExtractProps = { extract: BulletinExtract; date: string; now: number; done: boolean; title?: string; heading?: Heading };

function Extract({ extract, date, now, done, title, heading: Title = "h3" }: ExtractProps) {
  const { service, publishedAt, validFrom, validTo } = extract;
  const time = momentIn(service);
  const moment = (at: number) => `${time(at)}, ${ZONES[service]}`;
  const { state, covers } = bulletinStanding(extract, date, now);
  const validity = validFrom === null ? t.until(moment(validTo)) : t.from(time(validFrom), moment(validTo));
  return (
    <div className="prep-extract">
      {title !== "" && <Title>{title ?? SERVICES[service]}</Title>}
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
      <p className="hint">{creditOf(extract)}</p>
      <p className="hint">{t.full} <a href={LINKS[service]} rel="noopener">{LINKS[service]}</a></p>
    </div>
  );
}

/** Une entrée par zone traversée, dans l’ordre gardé : la zone du point haut d’abord. Aucun degré « de la sortie ». */
export function Zones({ zones, area, date, now, done, heading: Title }: { zones: KeptZone[]; area?: ZoneArea; date: string; now: number; done: boolean; heading: Heading }) {
  const start = startSentence(area, zones.map((zone) => zone.entry));
  return (
    <>
      {start && <p className="notice notice-warn"><strong>{start}</strong></p>}
      {area && area.uncoveredM >= 1 && zones.length > 0 && <p className="notice notice-warn">{z.uncovered(formatDistance(area.uncoveredM), formatDistance(area.totalM))}</p>}
      {area && zones.length === 0 && <p className="notice notice-warn">{z.noZone}</p>}
      {zones.length > 0 && <p className="hint">{z.order}</p>}
      {zones.map(({ entry, stale }) => (
        <div key={entry.key} className="prep-extract" data-testid="bulletin-zone">
          <Title>{zoneLabel(entry)}</Title>
          <p>{zoneShare(entry)}</p>
          {stale && <p className="notice notice-warn">{z.stale}</p>}
          {entry.extract ? (
            <Extract extract={entry.extract} date={date} now={now} done={done} title="" />
          ) : (
            <>
              <p className="notice notice-warn">{z[entry.status === "lu" ? "aucun" : entry.status]}</p>
              <p className="hint">{t.read} : {momentIn(entry.service)(entry.readAt)}, {ZONES[entry.service]}</p>
              <p className="hint">{z.of(z.services[entry.service])} : <a href={LINKS[entry.service]} rel="noopener">{LINKS[entry.service]}</a></p>
            </>
          )}
        </div>
      ))}
    </>
  );
}

/** Les extraits gardés, les mêmes en ligne, hors ligne et sur papier. AlpiSafe n'en tire ni avis ni résumé. */
export function ReviewBulletins({ bulletins: { shown, elsewhere, zones, area }, date, now, done }: { bulletins: Review["bulletins"]; date: string; now: number; done: boolean }) {
  return (
    <section className="prep-part" aria-labelledby="prep-bulletin">
      <h2 id="prep-bulletin">{t.title}</h2>
      <div className="prep-extracts">
        {elsewhere && <p className="notice notice-warn">{done ? t.elsewhereDone : t.elsewhere}</p>}
        {!elsewhere && shown.length === 0 && !zones && <p>{done ? t.noneDone : t.none}</p>}
        {shown.map((extract) => <Extract key={extract.service} extract={extract} date={date} now={now} done={done} />)}
        {shown.length > 0 && <p className="hint">{t.extract}</p>}
        {(zones || area) && (
          <>
            <h3>{z.title}</h3>
            <Zones zones={zones ?? []} area={area} date={date} now={now} done={done} heading="h4" />
          </>
        )}
      </div>
    </section>
  );
}
