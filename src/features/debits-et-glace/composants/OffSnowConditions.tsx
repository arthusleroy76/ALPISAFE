"use client";

/**
 * Conditions hors neige d'un départ : cours d'eau proches, vigilance crues et repère de gel (modèle). Sans dépendance à la carte :
 * la synthèse de la sortie peut le recevoir tel quel, avec le point de départ et son altitude.
 * Rien ne part avant le clic ; les deux demandes sont indépendantes. Pour un autre départ, donner une autre `key` : les réponses du précédent ne restent pas à l'écran.
 */
import { useRef, useState } from "react";
import { FrostResult } from "@/features/debits-et-glace/composants/FrostResult";
import { HydroResult, type CountryAnswer } from "@/features/debits-et-glace/composants/HydroResult";
import { VigilanceResult } from "@/features/debits-et-glace/composants/VigilanceResult";
import { countriesNear, type Country } from "@/features/debits-et-glace/logique/countries";
import type { VigilanceAnswer } from "@/features/debits-et-glace/logique/vigilance";
import type { Point } from "@/features/meteo-avalanches/meteo/logique/forecast";
import { frConditions } from "@/shared/i18n/fr-conditions";
import { fetchHydro, fetchVigilance } from "@/features/debits-et-glace/donnees/hydro";
import { fetchIce, type IceAnswer } from "@/features/debits-et-glace/donnees/ice";
import { providers, waterAvailable } from "@/shared/providers";

const t = frConditions;

const OPEN: Record<Country, boolean> = {
  fr: providers.hubeau.enabled, ch: providers.hydroCh.enabled, at: providers.hydroAt.enabled, "it-bz": providers.bolzano.enabled,
};

/** `day` : jour de la sortie (AAAA-MM-JJ) quand il est connu, pour ne pas montrer une vigilance qui ne le couvre pas. */
type Props = { point: Point; elevation: number | null; day?: string };
type Water = { stations: CountryAnswer[]; vigilance: VigilanceAnswer | null };
type Asked<T> = { answer: T; askedAt: number; elevation: number | null };

export function OffSnowConditions({ point, elevation, day }: Props) {
  const [hydro, setHydro] = useState<Asked<Water> | null>(null);
  const [ice, setIce] = useState<Asked<IceAnswer> | null>(null);
  const [askingHydro, setAskingHydro] = useState(false);
  const [askingIce, setAskingIce] = useState(false);
  const latest = useRef({ hydro: 0, ice: 0 });

  const askHydro = async () => {
    const request = (latest.current.hydro += 1);
    setAskingHydro(true);
    const near = countriesNear(point);
    // Les demandes partent ensemble et aucune ne lève : la panne d'une source n'efface pas les autres.
    const [stations, vigilance] = await Promise.all([
      Promise.all(near.filter((country) => OPEN[country]).map(async (country) => ({ country, answer: await fetchHydro(country, point) }))),
      providers.vigicrues.enabled && near.includes("fr") ? fetchVigilance(point) : null,
    ]);
    const answer = { stations, vigilance };
    if (request !== latest.current.hydro) return;
    setHydro({ answer, askedAt: Date.now(), elevation });
    setAskingHydro(false);
  };
  const askIce = async () => {
    const request = (latest.current.ice += 1);
    setAskingIce(true);
    const answer = await fetchIce(point, elevation);
    if (request !== latest.current.ice) return;
    setIce({ answer, askedAt: Date.now(), elevation });
    setAskingIce(false);
  };

  return (
    <div className="stack" data-testid="off-snow-conditions">
      {waterAvailable && (
        <section className="stack" aria-labelledby="hydro-title" data-testid="hydro-section">
          <h3 id="hydro-title">{t.hydro.title}</h3>
          <p className="hint">{t.hydro.intro}</p>
          <p className="hint">{t.hydro.sent}</p>
          <button type="button" className="button" disabled={askingHydro} onClick={() => void askHydro()}>{t.hydro.button}</button>
          <p role="status" className="hint">{askingHydro ? t.hydro.asking : ""}</p>
          {hydro?.answer.vigilance && <VigilanceResult answer={hydro.answer.vigilance} askedAt={hydro.askedAt} day={day} />}
          {hydro && <HydroResult answers={hydro.answer.stations} askedAt={hydro.askedAt} />}
          <h4>{t.hydro.limitsTitle}</h4>
          <ul>{t.hydro.limits.map((line) => <li key={line}>{line}</li>)}</ul>
          <p><a href="https://www.vigicrues.gouv.fr" target="_blank" rel="noopener noreferrer">{t.hydro.vigilanceLink}</a></p>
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
          {ice?.answer.status === "ok" && <FrostResult series={ice.answer.series} askedAt={ice.answer.askedAt} askedElevation={ice.elevation} />}
          <h4>{t.frost.limitsTitle}</h4>
          <ul>{t.frost.limits.map((line) => <li key={line}>{line}</li>)}</ul>
          <p><a href="https://www.camptocamp.org/outings" target="_blank" rel="noopener noreferrer">{t.frost.storiesLink}</a></p>
          <p className="hint">{t.frost.credit} <a href="https://open-meteo.com" target="_blank" rel="noopener noreferrer">Weather data by Open-Meteo.com</a></p>
        </section>
      )}
    </div>
  );
}
