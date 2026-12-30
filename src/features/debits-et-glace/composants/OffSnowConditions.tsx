"use client";

/**
 * Conditions hors neige d'un départ : cours d'eau proches, vigilance crues et repère de gel (modèle). Sans dépendance à la carte :
 * la synthèse de la sortie peut le recevoir tel quel, avec le point de départ et son altitude.
 * Rien ne part avant le clic ; les deux demandes sont indépendantes. Pour un autre départ, donner une autre `key` : les réponses du précédent ne restent pas à l'écran.
 */
import { More } from "@/ui/composants/More";
import { useRef, useState } from "react";
import { FrostResult } from "@/features/debits-et-glace/composants/FrostResult";
import { HydroResult } from "@/features/debits-et-glace/composants/HydroResult";
import { VigilanceResult } from "@/features/debits-et-glace/composants/VigilanceResult";
import { countriesNear, type Country } from "@/features/debits-et-glace/logique/countries";
import type { HydroAnswer } from "@/features/debits-et-glace/logique/hydro";
import type { VigilanceAnswer } from "@/features/debits-et-glace/logique/vigilance";
import type { Point } from "@/features/meteo-avalanches/meteo/logique/forecast";
import type { PassageInput } from "@/features/meteo-avalanches/meteo/logique/passage";
import { frConditions } from "@/shared/i18n/fr-conditions";
import { fetchHydro, fetchVigilance } from "@/features/debits-et-glace/donnees/hydro";
import { fetchIce, type IceAnswer } from "@/features/debits-et-glace/donnees/ice";
import { providers, waterAvailable } from "@/shared/providers";

const t = frConditions;

const OPEN: Record<Country, boolean> = {
  fr: providers.hubeau.enabled, ch: providers.hydroCh.enabled, at: providers.hydroAt.enabled, "it-bz": providers.bolzano.enabled,
};

/** `outing` : jour, heure et durée de la sortie quand ils sont connus, pour dire ce que le bulletin et les mesures ne couvrent pas. */
type Props = { point: Point; elevation: number | null; typedElevation?: boolean; outing?: PassageInput };
/** Les réponses arrivent une à une : `stations` et `vigilance` se remplissent au fil de l'eau. */
type Water = { near: Country[]; stations: Partial<Record<Country, HydroAnswer>>; vigilance: VigilanceAnswer | null; askedAt: number };
type Asked<T> = { answer: T; askedAt: number; elevation: number | null };

export function OffSnowConditions({ point, elevation, typedElevation, outing }: Props) {
  const [hydro, setHydro] = useState<Water | null>(null);
  const [ice, setIce] = useState<Asked<IceAnswer> | null>(null);
  const [askingHydro, setAskingHydro] = useState(false);
  const [askingIce, setAskingIce] = useState(false);
  const latest = useRef({ hydro: 0, ice: 0 });

  const askHydro = async () => {
    const request = (latest.current.hydro += 1);
    const near = countriesNear(point);
    setAskingHydro(true);
    setHydro({ near, stations: {}, vigilance: null, askedAt: Date.now() });
    const arrived = (add: (water: Water) => Partial<Water>) => {
      if (request === latest.current.hydro) setHydro((water) => water && { ...water, ...add(water), askedAt: Date.now() });
    };
    // Aucune de ces demandes ne lève : chacune s'affiche dès son arrivée, sans attendre ni effacer les autres.
    await Promise.all([
      ...near.filter((country) => OPEN[country]).map(async (country) => {
        const answer = await fetchHydro(country, point);
        arrived((water) => ({ stations: { ...water.stations, [country]: answer } }));
      }),
      providers.vigicrues.enabled && near.includes("fr") ? fetchVigilance(point).then((vigilance) => arrived(() => ({ vigilance }))) : null,
    ]);
    if (request === latest.current.hydro) setAskingHydro(false);
  };
  const askIce = async () => {
    const request = (latest.current.ice += 1);
    setAskingIce(true);
    const answer = await fetchIce(point, elevation);
    if (request !== latest.current.ice) return;
    setIce({ answer, askedAt: Date.now(), elevation });
    setAskingIce(false);
  };

  const vigilanceAsked = providers.vigicrues.enabled && hydro?.near.includes("fr");
  const anyAsked = vigilanceAsked || hydro?.near.some((country) => OPEN[country]);
  const silent = [
    ...(hydro?.vigilance?.status === "failed" ? [t.vigilance.source] : []),
    ...(hydro?.near.filter((country) => hydro.stations[country]?.status === "failed").map((country) => t.hydro.countries[country].name) ?? []),
  ];

  return (
    <div className="stack" data-testid="off-snow-conditions">
      {waterAvailable && (
        <section className="stack" aria-labelledby="hydro-title" data-testid="hydro-section">
          <h3 id="hydro-title">{t.hydro.title}</h3>
          <p className="hint">{t.hydro.intro} <More label="Stations couvertes">{t.hydro.coverage}</More></p>
          <p className="hint">{t.hydro.sent} <More label="Ce qui part">{t.hydro.sentMore}</More></p>
          <button type="button" className="button" disabled={askingHydro} onClick={() => void askHydro()}>{t.hydro.button}</button>
          <p role="status" className="hint">{askingHydro ? t.hydro.asking : !hydro ? "" : anyAsked ? t.hydro.done(silent) : t.hydro.notAsked}</p>
          {hydro?.vigilance && <VigilanceResult answer={hydro.vigilance} askedAt={hydro.askedAt} outing={outing} />}
          {hydro?.near.includes("fr") && !vigilanceAsked && <p className="notice" data-testid="vigilance-closed">{t.vigilance.closed}</p>}
          {hydro && (
            <HydroResult
              answers={hydro.near.flatMap((country) => { const answer = hydro.stations[country]; return answer ? [{ country, answer }] : []; })}
              closed={hydro.near.filter((country) => !OPEN[country])}
              nowhere={hydro.near.length === 0}
              askedAt={hydro.askedAt}
              outing={outing}
            />
          )}
          <h4>{t.hydro.limitsTitle}</h4>
          <ul className="limits">{t.hydro.limits.map((line) => <li key={line}>{line}</li>)}</ul>
          <p><a className="button button-quiet" href="https://www.vigicrues.gouv.fr" target="_blank" rel="noopener noreferrer">{t.hydro.vigilanceLink}</a></p>
        </section>
      )}
      {providers.weather.enabled && (
        <section className="stack" aria-labelledby="frost-title" data-testid="frost-section">
          <h3 id="frost-title">{t.frost.title}</h3>
          <p className="hint">{t.frost.intro}</p>
          <p className="hint">{t.frost.sent}</p>
          <button type="button" className="button" disabled={askingIce} onClick={() => void askIce()}>{t.frost.button}</button>
          <p role="status" className="hint">{askingIce ? t.frost.asking : ""}</p>
          {ice?.answer.status === "failed" && <p role="alert" className="notice notice-warn">{t.frost.failed}</p>}
          {ice?.answer.status === "busy" && <p role="alert" className="notice notice-warn">{t.frost.busy}</p>}
          {ice?.answer.status === "ok" && <FrostResult series={ice.answer.series} askedAt={ice.answer.askedAt} askedElevation={ice.elevation} typed={typedElevation} />}
          <h4>{t.frost.limitsTitle}</h4>
          <ul className="limits">{t.frost.limits.map((line) => <li key={line}>{line}</li>)}</ul>
          <p><a href="https://www.camptocamp.org/outings" target="_blank" rel="noopener noreferrer">{t.frost.storiesLink}</a></p>
          <p className="hint">{t.frost.credit} <a href="https://open-meteo.com" target="_blank" rel="noopener noreferrer">Weather data by Open-Meteo.com</a></p>
        </section>
      )}
    </div>
  );
}
