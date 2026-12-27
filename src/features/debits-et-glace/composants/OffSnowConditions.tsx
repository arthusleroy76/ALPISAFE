"use client";

/**
 * Conditions hors neige d'un départ : cours d'eau proches (Hub'Eau) et repère de gel (modèle). Sans dépendance à la carte :
 * la synthèse de la sortie peut le recevoir tel quel, avec le point de départ et son altitude.
 * Rien ne part avant le clic ; les deux demandes sont indépendantes. Pour un autre départ, donner une autre `key` : les réponses du précédent ne restent pas à l'écran.
 */
import { useRef, useState } from "react";
import { FrostResult } from "@/features/debits-et-glace/composants/FrostResult";
import { HydroResult } from "@/features/debits-et-glace/composants/HydroResult";
import type { HydroAnswer } from "@/features/debits-et-glace/logique/hydro";
import type { Point } from "@/features/meteo-avalanches/meteo/logique/forecast";
import { frConditions } from "@/shared/i18n/fr-conditions";
import { fetchHydro } from "@/features/debits-et-glace/donnees/hydro";
import { fetchIce, type IceAnswer } from "@/features/debits-et-glace/donnees/ice";
import { providers } from "@/shared/providers";

const t = frConditions;

type Props = { point: Point; elevation: number | null };
type Asked<T> = { answer: T; askedAt: number; elevation: number | null };

export function OffSnowConditions({ point, elevation }: Props) {
  const [hydro, setHydro] = useState<Asked<HydroAnswer> | null>(null);
  const [ice, setIce] = useState<Asked<IceAnswer> | null>(null);
  const [askingHydro, setAskingHydro] = useState(false);
  const [askingIce, setAskingIce] = useState(false);
  const latest = useRef({ hydro: 0, ice: 0 });

  const askHydro = async () => {
    const request = (latest.current.hydro += 1);
    setAskingHydro(true);
    const answer = await fetchHydro(point);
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
      {providers.hubeau.enabled && (
        <section className="stack" aria-labelledby="hydro-title" data-testid="hydro-section">
          <h3 id="hydro-title">{t.hydro.title}</h3>
          <p className="hint">{t.hydro.intro}</p>
          <p className="hint">{t.hydro.sent}</p>
          <button type="button" className="button" disabled={askingHydro} onClick={() => void askHydro()}>{t.hydro.button}</button>
          <p role="status" className="hint">{askingHydro ? t.hydro.asking : ""}</p>
          {hydro && <HydroResult answer={hydro.answer} askedAt={hydro.askedAt} />}
          <h4>{t.hydro.limitsTitle}</h4>
          <ul>{t.hydro.limits.map((line) => <li key={line}>{line}</li>)}</ul>
          <p className="hint">{t.hydro.vigilance} <a href="https://www.vigicrues.gouv.fr" target="_blank" rel="noopener noreferrer">{t.hydro.vigilanceLink}</a></p>
          <p className="hint">{t.hydro.credit}</p>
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
