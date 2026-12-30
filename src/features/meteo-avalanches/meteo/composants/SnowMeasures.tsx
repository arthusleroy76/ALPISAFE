"use client";

/** Mesures de stations et relevés de postes les plus proches du point, au clic. */
import { createContext, Fragment, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { DAILY_TIMEZONE, type AlpineStationView, type AlpineValues, type Field } from "@/features/meteo-avalanches/meteo/logique/alpine-stations";
import { SWISS_INTERVAL_MINUTES, type SwissStationView } from "@/features/meteo-avalanches/meteo/logique/meteosuisse";
import { compass, formatClock, formatMoment, formatWhole, type Point } from "@/features/meteo-avalanches/meteo/logique/forecast";
import { DepthHistory } from "./DepthHistory";
import type { NearPost, Post } from "@/features/meteo-avalanches/meteo/logique/nivo";
import { SNOW_EXPIRED_SECONDS, SNOW_FAR_KM, SNOW_MAX_KM, SNOW_OLD_SECONDS, type SnowNote, type SnowStationView } from "@/features/meteo-avalanches/meteo/logique/snow";
import type { TyrolStationView, TyrolValues } from "@/features/meteo-avalanches/meteo/logique/tyrol";
import { coversPoint } from "@/features/meteo-avalanches/meteo/logique/station-coverage";
import { fetchNearbySnow, type AlpineSource, type NearbySnow } from "@/features/meteo-avalanches/meteo/donnees/snow";
import { snowTexts } from "@/shared/i18n/fr-neige";
import { providers } from "@/shared/providers";

type Step = "idle" | "asking" | "failed";
const texts = snowTexts.measure;
/** Heure d’une valeur en retard sur la mesure de sa station ; rien sinon. */
const late = (time: number | undefined, timezone: string) => (time === undefined ? "" : ` (${texts.atClock(formatClock(time, timezone))})`);

const ago = (seconds: number) =>
  seconds < 3600 ? texts.ago.minutes(Math.max(1, Math.round(seconds / 60))) : texts.ago.hours(Math.round(seconds / 3600));

/** Une valeur absente s'écrit « non fourni », accordé avec ce qu'elle mesure, jamais zéro. */
const amount = (value: number | null | undefined, unit: string, absent: string = snowTexts.absent) =>
  value === null || value === undefined ? absent : `${formatWhole(value)} ${unit}`;
const { absentFeminine } = snowTexts;
const wind = (speed: number | null | undefined, direction: number | null | undefined) =>
  texts.from(amount(speed, "km/h"), speed ? compass(direction ?? null) : null);
const distance = (km: number) => (Math.round(km * 10) / 10).toLocaleString("fr-FR");

const noteText = (note: SnowNote) => {
  if (note === "far") return texts.notes.far(SNOW_FAR_KM);
  if (note === "old") return texts.notes.old(SNOW_OLD_SECONDS / 3600);
  if (note === "expired") return texts.notes.expired(SNOW_EXPIRED_SECONDS / 3600);
  return texts.notes["no-value"];
};

/** Niveau des titres de groupe : un cran sous « Mesure », qui dépend de la page. */
const GroupHeading = createContext<"h4" | "h5">("h5");

/** Faux quand aucun réseau de stations n'est branché : il n'y a alors rien à demander. */
export const hasSnowStations = [providers.snowStations, providers.nivoFr, providers.meteoSwiss, providers.tyrolStations, providers.geosphere, providers.bolzano, providers.piemonte, providers.trentino].some((provider) => provider.enabled);

function Group({ title, empty, children }: { title: string; empty: boolean; children: ReactNode }) {
  const level = useContext(GroupHeading);
  if (empty) return null;
  return (
    <div className="stack">
      {level === "h4" ? <h4>{title}</h4> : <h5>{title}</h5>}
      {children}
    </div>
  );
}

function Station({ station, kind, timezone, askedAt }: { station: SnowStationView; kind: "snow" | "wind"; timezone: string; askedAt: number }) {
  const { weather } = station;
  // Une station de vent ne mesure pas la neige : son absence de hauteur n'est pas à signaler.
  const notes = kind === "wind" ? station.notes.filter((note) => note === "far") : station.notes;
  return (
    <li>
      <strong>{station.label} ({station.code})</strong>
      <span>{texts.place(distance(station.km), formatWhole(station.elevation))}</span>
      {station.depth !== null && station.measuredAt !== null && station.ageSeconds !== null && (
        <span>{texts.reading(formatWhole(station.depth), formatMoment(station.measuredAt, timezone), ago(station.ageSeconds))}</span>
      )}
      {kind === "snow" && station.history && <DepthHistory station={station.label} elevation={station.elevation} days={station.history} timezone={timezone} />}
      <span>
        {weather
          ? texts.stationWeather(amount(weather.air, "°C"), wind(weather.windKmh, weather.windFrom), amount(weather.gustKmh, "km/h", absentFeminine), formatMoment(weather.at, timezone), ago(Math.max(0, askedAt / 1000 - weather.at)))
          : texts.noWeather}
      </span>
      {notes.map((note) => <span key={note}>{kind === "wind" ? texts.notes.farWind(SNOW_FAR_KM) : noteText(note)}</span>)}
    </li>
  );
}

const millimetres = (value: number | null | undefined) =>
  value === null || value === undefined ? `${absentFeminine}s` : `${value.toLocaleString("fr-FR", { maximumFractionDigits: 1 })} mm`;

function SwissStation({ station, timezone }: { station: SwissStationView; timezone: string }) {
  const { reading, measuredAt, ageSeconds } = station;
  return (
    <li>
      <strong>{station.label} ({station.code})</strong>
      <span>{texts.place(distance(station.km), formatWhole(station.elevation))}</span>
      {reading && measuredAt !== null && ageSeconds !== null && (
        <>
          <span>{texts.stationWeather(amount(reading.air, "°C"), wind(reading.windKmh, reading.windFrom), amount(reading.gustKmh, "km/h", absentFeminine), formatMoment(measuredAt, timezone), ago(ageSeconds), SWISS_INTERVAL_MINUTES)}</span>
          {station.measuresSnow && <span>{texts.swissDepth(amount(reading.depth, "cm", absentFeminine))}</span>}
          <details>
            <summary>{texts.swissMore}</summary>
            <span>{texts.swissDetails(amount(reading.humidity, "%", absentFeminine), millimetres(reading.rain), amount(reading.sunshine, "min"))}</span>
          </details>
        </>
      )}
      {station.notes.map((note) => (
        <span key={note}>
          {note === "far" ? texts.notes.farWeather(SNOW_FAR_KM)
            : note === "old" ? texts.notes.old(SNOW_OLD_SECONDS / 3600, SWISS_INTERVAL_MINUTES)
              : note === "expired" ? texts.notes.expired(SNOW_EXPIRED_SECONDS / 3600)
                : texts.swissNoValue}
        </span>
      ))}
    </li>
  );
}

const change = (value: number | null) =>
  value === null ? absentFeminine : `${Math.round(value) > 0 ? "+" : ""}${formatWhole(value)} cm`;

function TyrolSnow({ values }: { values: TyrolValues }) {
  return <span>{texts.tyrolSnow(amount(values.depth, "cm", absentFeminine), change(values.depthChange24))}</span>;
}

function TyrolStation({ station, kind, timezone }: { station: TyrolStationView; kind: "snow" | "wind"; timezone: string }) {
  const { values } = station;
  const weather = values && [values.air, values.windKmh, values.gustKmh].some((value) => value !== null);
  return (
    <li>
      <strong>{texts.stationPlace(station.name, formatWhole(station.elevation), distance(station.km))}</strong>
      <span>{texts.measuredAt(formatMoment(station.measuredAt, timezone), ago(station.ageSeconds))}</span>
      {values && kind === "snow" && <TyrolSnow values={values} />}
      {values?.noDepth && <span>{texts.noDepth}</span>}
      {values && (
        <span>
          {weather
            ? texts.airWind(amount(values.air, "°C"), wind(values.windKmh, values.windFrom), amount(values.gustKmh, "km/h", absentFeminine))
            : texts.tyrolNoWeather}
        </span>
      )}
      {station.notes.map((note) => (
        <span key={note}>
          {note === "far" ? (kind === "wind" ? texts.notes.farWind(SNOW_FAR_KM) : texts.notes.far(SNOW_FAR_KM))
            : note === "old" ? texts.tyrolOld(SNOW_OLD_SECONDS / 3600)
              : texts.notes.expired(SNOW_EXPIRED_SECONDS / 3600)}
        </span>
      ))}
    </li>
  );
}

/** Les valeurs d'une station, chacune datée seulement quand elle est plus ancienne que la mesure de la station. */
function AlpineAirWind({ values, timezone }: { values: AlpineValues; timezone: string }) {
  const at = (field: Field) => late(values.times?.[field], timezone);
  const direction = values.windKmh ? compass(values.windFrom) : null;
  const directionTime = values.times?.windFrom;
  // Même heure pour la vitesse et la direction : une seule mention ; sinon la direction en retard est nommée.
  const together = !direction || directionTime === values.times?.windKmh;
  const speed = amount(values.windKmh, "km/h");
  const mean = together
    ? `${texts.from(speed, direction)}${at("windKmh")}`
    : `${texts.from(`${speed}${at("windKmh")}`, direction)}${directionTime === undefined ? "" : ` (${texts.directionAt(formatClock(directionTime, timezone))})`}`;
  return <span>{texts.airWind(`${amount(values.air, "°C")}${at("air")}`, mean, `${amount(values.gustKmh, "km/h", absentFeminine)}${at("gustKmh")}`)}</span>;
}

function AlpineStation({ station, kind, timezone, daily }: { station: AlpineStationView; kind: "snow" | "wind"; timezone: string; daily: boolean }) {
  const { values } = station;
  return (
    <li>
      <strong>{texts.stationPlace(station.name, formatWhole(station.elevation), distance(station.km))}</strong>
      <span>
        {daily
          ? texts.dailyReading(formatMoment(station.measuredAt, DAILY_TIMEZONE), ago(station.ageSeconds))
          : texts.measuredAt(formatMoment(station.measuredAt, timezone), ago(station.ageSeconds))}
      </span>
      {values && kind === "snow" && <span>{texts.swissDepth(amount(values.depth, "cm", absentFeminine))}{late(values.times?.depth, timezone)}</span>}
      {values?.noDepth && <span>{texts.noDepth}</span>}
      {values && !daily && <AlpineAirWind values={values} timezone={timezone} />}
      {station.notes.map((note) => (
        <span key={note}>
          {note === "far" ? (kind === "wind" ? texts.notes.farWind(SNOW_FAR_KM) : texts.notes.far(SNOW_FAR_KM))
            : note === "old" ? texts.alpineOld(SNOW_OLD_SECONDS / 3600)
              : note === "yesterday" ? texts.yesterday
                : note === "day-before" ? texts.dayBefore
                  : texts.notes.expired(SNOW_EXPIRED_SECONDS / 3600)}
        </span>
      ))}
    </li>
  );
}

function PostEntry({ near, timezone, children }: { near: NearPost; timezone: string; children: ReactNode }) {
  const { post } = near;
  return (
    <li>
      <strong>{post.label}</strong>
      <span>{texts.place(distance(near.km), formatWhole(post.elevation), "poste")}</span>
      {children}
      <span>{texts.measuredAt(formatMoment(post.measuredAt, timezone), ago(near.ageSeconds))}</span>
      {near.far && <span>{texts.farPost(SNOW_FAR_KM)}</span>}
    </li>
  );
}

function FrenchValues({ post }: { post: Post }) {
  return (
    <>
      <span>{texts.postSnow(amount(post.depth, "cm", absentFeminine), amount(post.fresh, "cm", absentFeminine))}</span>
      <span>{texts.postWeather(amount(post.air, "°C"), wind(post.windKmh, post.windFrom), amount(post.snowSurface, "°C", absentFeminine))}</span>
      <span>{texts.drift(post.drift ?? null)}</span>
      {post.avalanche && <span>{texts.avalanche(post.avalanche.kind, post.avalanche.altitude, post.avalanche.aspect)}</span>}
    </>
  );
}

function Results({ answer, timezone, reference }: { answer: Extract<NearbySnow, { status: "ok" }>; timezone: string; reference: string }) {
  const shared = { timezone, askedAt: answer.askedAt };
  return (
    <>
      <p className="hint">{reference}</p>
      <Group title={texts.groups.stations} empty={!answer.stations.length}>
        <ul className="forecast-models">{answer.stations.map((entry) => <Station key={entry.code} station={entry} kind="snow" {...shared} />)}</ul>
      </Group>
      <Group title={texts.groups.wind} empty={!answer.wind.length}>
        <ul className="forecast-models">{answer.wind.map((entry) => <Station key={entry.code} station={entry} kind="wind" {...shared} />)}</ul>
      </Group>
      <Group title={texts.groups.swiss} empty={!answer.swiss.length}>
        <ul className="forecast-models">{answer.swiss.map((entry) => <SwissStation key={entry.code} station={entry} timezone={timezone} />)}</ul>
      </Group>
      <Group title={texts.groups.tyrol} empty={!answer.tyrol.length}>
        <ul className="forecast-models">{answer.tyrol.map((entry) => <TyrolStation key={entry.id} station={entry} kind="snow" timezone={timezone} />)}</ul>
      </Group>
      <Group title={texts.groups.tyrolWind} empty={!answer.tyrolWind.length}>
        <ul className="forecast-models">{answer.tyrolWind.map((entry) => <TyrolStation key={entry.id} station={entry} kind="wind" timezone={timezone} />)}</ul>
      </Group>
      {answer.alpine.map(({ source, snow, wind }) => (
        <Fragment key={source}>
          <Group title={texts.alpine[source].snow} empty={!snow.length}>
            <ul className="forecast-models">{snow.map((entry) => <AlpineStation key={entry.id} station={entry} kind="snow" timezone={timezone} daily={source === "piemonte"} />)}</ul>
          </Group>
          <Group title={texts.alpine[source].wind ?? ""} empty={!wind.length}>
            <ul className="forecast-models">{wind.map((entry) => <AlpineStation key={entry.id} station={entry} kind="wind" timezone={timezone} daily={source === "piemonte"} />)}</ul>
          </Group>
        </Fragment>
      ))}
      <Group title={texts.groups.plots} empty={!answer.plots.length}>
        <ul className="forecast-models">
          {answer.plots.map((near) => (
            <PostEntry key={near.post.code} near={near} timezone={timezone}>
              <span>{texts.plot(amount(near.post.depth, "cm", absentFeminine), amount(near.post.fresh, "cm", absentFeminine))}</span>
            </PostEntry>
          ))}
        </ul>
      </Group>
      <Group title={texts.groups.french} empty={!answer.french.length}>
        <ul className="forecast-models">
          {answer.french.map((near) => (
            <PostEntry key={near.post.code} near={near} timezone={timezone}>
              <FrenchValues post={near.post} />
              {near.post.history && <DepthHistory station={near.post.label} elevation={near.post.elevation} days={near.post.history} timezone={timezone} />}
            </PostEntry>
          ))}
        </ul>
        <p className="hint">
          {answer.french.every((near) => !near.post.avalanche) && `${texts.noAvalanche} `}
          {texts.avalancheCaveat}
        </p>
      </Group>
      {(answer.stations.some((station) => station.history) || answer.french.some((near) => near.post.history)) && (
        <p className="hint">
          {texts.history.change} {texts.history.point}
          {/* La mention ne vaut que pour les réseaux dont la source la porte : le SLF, pas le fichier français. */}
          {answer.stations.some((station) => station.history) && ` ${texts.history.unchecked}`}
        </p>
      )}
      <p className="hint">{texts.asked(formatMoment(answer.askedAt / 1000, timezone))}</p>
    </>
  );
}

export function SnowMeasures({ point, timezone, reference = texts.reference, heading: Heading = "h4" }: {
  point: Point; timezone: string;
  /** Dit d'où les stations sont cherchées. */
  reference?: string;
  heading?: "h3" | "h4";
}) {
  const [step, setStep] = useState<Step>("idle");
  const [answer, setAnswer] = useState<NearbySnow | null>(null);
  const latest = useRef(0);
  const heading = useRef<HTMLHeadingElement>(null);
  // Après la demande, le lecteur d'écran et le clavier arrivent sur le résultat, pas sur un bouton disparu.
  useEffect(() => {
    if (answer || step === "failed") heading.current?.focus();
  }, [answer, step]);
  const slf = providers.snowStations.enabled;
  const france = providers.nivoFr.enabled;
  const swiss = providers.meteoSwiss.enabled ? providers.meteoSwiss.url : undefined;
  const tyrol = providers.tyrolStations.enabled && coversPoint("tyrol", point);
  const alpine = (["geosphere", "bolzano", "piemonte", "trentino"] as const satisfies readonly AlpineSource[]).filter((source) => providers[source].enabled && coversPoint(source, point));
  const wholeLists = [...(tyrol ? [texts.networks.tyrol] : []), ...alpine.flatMap((source) => (source === "trentino" ? [] : [texts.networks[source]]))];
  const trentino = alpine.includes("trentino");
  const ask = async () => {
    const request = (latest.current += 1);
    setStep("asking");
    const result = await fetchNearbySnow(point, { slf, france, meteoSwiss: swiss, tyrol, alpine });
    if (request !== latest.current) return;
    setAnswer(result.status === "failed" ? null : result);
    setStep(result.status === "failed" ? "failed" : "idle");
  };
  return (
    <section className="stack" aria-labelledby="snow-measure-title" data-testid="snow-measure">
      <Heading id="snow-measure-title" ref={heading} tabIndex={-1}>{texts.title}</Heading>
      {!answer && <p className="hint">{texts.send}</p>}
      {!answer && swiss && <p className="hint">{texts.swissSend}</p>}
      {!answer && (wholeLists.length > 0 || trentino) && <p className="hint">{texts.otherSend(wholeLists, trentino)}</p>}
      {!answer && <button type="button" className="button" disabled={step === "asking"} onClick={() => void ask()}>{texts.button}</button>}
      {step === "failed" && <p role="alert" className="notice">{texts.failed}</p>}
      <p role="status" className="hint">{step === "asking" ? texts.asking : ""}</p>
      {answer?.status === "none" && <p className="notice">{texts.none}</p>}
      {answer?.status === "ok" && (
        <>
          {answer.failed.map((source) => <p key={source} className="notice">{texts.sourceFailed[source]}</p>)}
          <GroupHeading value={Heading === "h3" ? "h4" : "h5"}>
            <Results answer={answer} timezone={timezone} reference={reference} />
          </GroupHeading>
        </>
      )}
      {france && <p className="hint">{texts.frenchLimits}</p>}
      <p className="hint">{texts.limits}</p>
      <p className="hint">{texts.thresholds(SNOW_FAR_KM, SNOW_OLD_SECONDS / 3600, SNOW_MAX_KM, { abroad: tyrol || alpine.length > 0, piemonte: alpine.includes("piemonte") })}</p>
      {slf && (
        <p className="hint">
          {texts.source}<a href="https://www.slf.ch" rel="noopener">{texts.sourceName}</a>{texts.licenceWord}
          <a href="https://creativecommons.org/licenses/by/4.0/" rel="license noopener">CC BY 4.0</a>{texts.sourceEnd}
        </p>
      )}
      {swiss && (
        <p className="hint">
          <a href="https://opendatadocs.meteoswiss.ch/a-data-groundbased/a1-automatic-weather-stations" rel="noopener">{texts.swissSource}</a>{texts.licenceWord}
          <a href="https://creativecommons.org/licenses/by/4.0/" rel="license noopener">CC BY 4.0</a>{texts.swissSourceEnd}
        </p>
      )}
      {tyrol && (
        <p className="hint">
          {texts.tyrolSource}<a href="https://lawinen.report" rel="noopener">{texts.tyrolSourceName}</a>{texts.licenceWord}
          <a href="https://creativecommons.org/licenses/by/4.0/" rel="license noopener">CC BY 4.0</a>{texts.tyrolSourceEnd}
        </p>
      )}
      {alpine.map((source) => {
        const credit = texts.alpine[source].credit;
        return (
          <p key={source} className="hint">
            {credit.before}<a href={credit.href} rel="noopener">{credit.name}</a>{texts.licenceWord}
            <a href={credit.licenceHref} rel="license noopener">{credit.licence}</a>{credit.end}
          </p>
        );
      })}
      {france && (
        <p className="hint">
          {texts.franceSource}<a href="https://www.data.gouv.fr/datasets/archive-reseau-nivo-meteorologique" rel="noopener">{texts.franceSourceName}</a>{", "}
          <a href="https://www.etalab.gouv.fr/licence-ouverte-open-licence/" rel="license noopener">Licence Ouverte 2.0</a>{texts.franceSourceEnd}
        </p>
      )}
    </section>
  );
}
