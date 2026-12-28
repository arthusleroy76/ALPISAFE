import { DangerIcon } from "@/features/meteo-avalanches/avalanches/composants/DangerIcon";
import { RiskIcon } from "@/ui/composants/RiskIcon";
import { BRA_WORDS, type Bra } from "@/features/meteo-avalanches/avalanches/logique/bra";
import type { BraDetails as Details, BraSituation, BraSnowDay, BraWind } from "@/features/meteo-avalanches/avalanches/logique/bra-details";
import { frAvalanche } from "@/shared/i18n/fr-avalanche";

const texts = frAvalanche.avalancheFr.details;

const paris = (options: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat("fr-FR", { timeZone: "Europe/Paris", ...options });
const LONG = paris({ weekday: "long", day: "numeric", month: "long" });
const SHORT = paris({ weekday: "short", day: "numeric", month: "short" });

const cm = (value: number | null) => (value === null ? texts.unknown : String(value));
const metres = (value: number | null) => (value === null ? texts.unknown : `${value}\u00a0m`);

function range({ min, max }: { min: number | null; max: number | null }) {
  if (min === null) return max === null ? texts.unknown : `max. ${max}`;
  if (max === null) return `min. ${min}`;
  return min === max ? String(min) : `${min} à ${max}`;
}

export function BraSituations({ situations }: { situations: BraSituation[] }) {
  if (situations.length === 0) return null;
  return (
    <div className="stack">
      <h3>{texts.situations}</h3>
      <ul className="bra-situations">
        {situations.map((situation) => <li key={situation.type}><RiskIcon name={situation.type} />{situation.label}</li>)}
      </ul>
    </div>
  );
}

function FreshSnow({ fresh }: { fresh: NonNullable<Details["fresh"]> }) {
  const title = texts.fresh(fresh.altitude);
  const rain = fresh.days.some((day) => day.rain !== null);
  const nature = (day: BraSnowDay) => (day.forecast === null ? texts.unknown : day.forecast ? texts.forecast : texts.analysis);
  return (
    <div className="stack">
      <h3>{title}</h3>
      <table className="bra-table">
        <caption className="sr-only">{title}, {texts.freshCaption}</caption>
        <thead>
          <tr>
            <th scope="col">{texts.until}</th>
            <th scope="col">{texts.nature}</th>
            <th scope="col" className="bra-number">{texts.snowCm}</th>
            {rain && <th scope="col" className="bra-number">{texts.rainMm}</th>}
          </tr>
        </thead>
        <tbody>
          {fresh.days.map((day) => (
            <tr key={day.at}>
              <th scope="row">{SHORT.format(day.at)}</th>
              <td>{nature(day)}</td>
              <td className="bra-number">{range(day)}</td>
              {rain && <td className="bra-number">{cm(day.rain)}</td>}
            </tr>
          ))}
        </tbody>
      </table>
      <p className="hint">{texts.estimate}</p>
    </div>
  );
}

function Depth({ depth }: { depth: NonNullable<Details["depth"]> }) {
  return (
    <div className="stack">
      <h3>{texts.depth}</h3>
      {depth.at !== null && <p className="hint">{texts.measured(LONG.format(depth.at))}</p>}
      {(depth.north !== null || depth.south !== null) && <p>{texts.continuous(metres(depth.north), metres(depth.south))}</p>}
      {depth.levels.length > 0 && (
        <table className="bra-table">
          <caption className="sr-only">{texts.depthCaption}</caption>
          <thead>
            <tr>
              <th scope="col">{texts.altitude}</th>
              <th scope="col" className="bra-number">{texts.north}</th>
              <th scope="col" className="bra-number">{texts.south}</th>
            </tr>
          </thead>
          <tbody>
            {depth.levels.map((level) => (
              <tr key={level.altitude}>
                <th scope="row">{metres(level.altitude)}</th>
                <td className="bra-number">{cm(level.north)}</td>
                <td className="bra-number">{cm(level.south)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
      <p className="hint">{texts.estimate}</p>
    </div>
  );
}

const wind = ({ from, speed }: BraWind) =>
  from === null && speed === null ? texts.unknown : [from, speed === null ? null : `${speed}\u00a0km/h`].filter(Boolean).join(" ");

function Weather({ weather }: { weather: NonNullable<Details["weather"]> }) {
  const { times } = weather;
  // Le « soir » est daté à minuit : une heure plus tôt le rend à son jour.
  const days = [...new Set(times.map((time) => LONG.format(time.at - 3_600_000)))];
  const rows: Array<[string, string[]]> = [
    [texts.sky, times.map((time) => time.sky ?? texts.unknown)],
    [texts.rainSnow, times.map((time) => (time.rainSnow === "sec" ? texts.dry : metres(time.rainSnow)))],
    [texts.iso0, times.map((time) => metres(time.iso0))],
    ...weather.windAltitudes.map((altitude, i): [string, string[]] => [texts.wind(altitude), times.map((time) => wind(time.winds[i]))]),
  ];
  if (times.some((time) => time.cloudSea !== null)) rows.push([texts.cloudSea, times.map((time) => (time.cloudSea === null ? "—" : metres(time.cloudSea)))]);
  return (
    <div className="stack">
      <h3>{texts.weather}</h3>
      {days.length > 0 && <p className="hint">{texts.weatherFor(days.join(", "))}</p>}
      {weather.comment && <p>{weather.comment}</p>}
      {times.length > 0 && (
        <table className="bra-table bra-weather">
          <caption className="sr-only">{texts.weatherCaption}</caption>
          <thead>
            <tr>
              <td />
              {times.map((time) => <th key={time.at} scope="col">{time.moment ?? SHORT.format(time.at)}</th>)}
            </tr>
          </thead>
          <tbody>
            {rows.map(([label, cells]) => (
              <tr key={label}>
                <th scope="row">{label}</th>
                {cells.map((cell, i) => <td key={times[i].at}>{cell}</td>)}
              </tr>
            ))}
          </tbody>
        </table>
      )}
      {times.length > 0 && <p className="hint">{texts.windFrom}</p>}
    </div>
  );
}

function Week({ week }: { week: NonNullable<Details["week"]> }) {
  const snow = week.days.some((day) => day.snow);
  return (
    <div className="stack">
      <h3>{texts.week}</h3>
      <table className="bra-table">
        <caption className="sr-only">{texts.week}</caption>
        <thead>
          <tr>
            <th scope="col">{texts.day}</th>
            <th scope="col">{texts.level}</th>
            {snow && <th scope="col" className="bra-number">{texts.weekSnow(week.altitude)}</th>}
          </tr>
        </thead>
        <tbody>
          {week.days.map((day) => (
            <tr key={day.at}>
              <th scope="row">{SHORT.format(day.at)}</th>
              <td>{day.level === null ? texts.unknown : <><DangerIcon level={day.level} />{day.level} sur 5, {BRA_WORDS[day.level]}</>}</td>
              {snow && <td className="bra-number">{day.snow ? range(day.snow) : texts.unknown}</td>}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function BraSections({ bulletin }: { bulletin: Bra }) {
  const { details, writtenAt } = bulletin;
  if (!details) return null;
  return (
    <>
      {details.fresh && <FreshSnow fresh={details.fresh} />}
      {details.depth && <Depth depth={details.depth} />}
      {details.quality && (
        <div className="stack">
          <h3>{texts.quality}</h3>
          {writtenAt !== null && <p className="hint">{texts.written(LONG.format(writtenAt))}</p>}
          {details.quality.split("\n").filter((line) => line.trim()).map((line, i) => <p key={i}>{line}</p>)}
        </div>
      )}
      {details.weather && <Weather weather={details.weather} />}
      {details.week && <Week week={details.week} />}
    </>
  );
}
