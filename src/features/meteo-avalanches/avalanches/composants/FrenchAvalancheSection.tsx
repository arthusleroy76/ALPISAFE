"use client";

import { useEffect } from "react";
import { DangerIcon } from "./DangerIcon";
import { AltitudeBand } from "./AltitudeBand";
import { More } from "@/ui/composants/More";
import { BRA_WORDS, braState, MASSIFS, OFFICIAL_BRA, type Bra, type BraLevel } from "@/features/meteo-avalanches/avalanches/logique/bra";
import { compassOf } from "@/features/meteo-avalanches/avalanches/logique/common";
import { frAvalanche } from "@/shared/i18n/fr-avalanche";
import { BraSections, BraSituations } from "./BraDetails";
import { OrientationRose } from "@/ui/composants/OrientationRose";
import type { FrenchAvalanche } from "./useFrenchAvalanche";
import { useNow } from "@/shared/hooks/useNow";

/** Heure de Paris : celle dans laquelle le bulletin est écrit. */
const moment = (value: number) =>
  new Intl.DateTimeFormat("fr-FR", { timeZone: "Europe/Paris", weekday: "short", day: "numeric", month: "long", hour: "2-digit", minute: "2-digit" }).format(value).replace(":", "\u00a0h\u00a0");
const day = (value: number) => new Intl.DateTimeFormat("fr-FR", { timeZone: "Europe/Paris", weekday: "long", day: "numeric", month: "long" }).format(value);

const ZONES = [...new Set(MASSIFS.map((m) => m.zone))];

const LevelLine = ({ level, where, evolution }: BraLevel) => (
  <p className="danger-level">
    <DangerIcon level={level} />
    <strong>
      {[`Degré ${level} sur 5 : ${BRA_WORDS[level]}`, where].filter(Boolean).join(", ")}
      {evolution !== null && <>, <DangerIcon level={evolution} />évoluant vers {evolution} ({BRA_WORDS[evolution]})</>}
    </strong>
    <AltitudeBand elevation={where} />
  </p>
);

function Lines({ text }: { text: string }) {
  return <>{text.split("\n").filter((line) => line.trim()).map((line, i) => <p key={i}>{line}</p>)}</>;
}

function Valid({ bulletin }: { bulletin: Bra }) {
  // Le degré le plus haut d'abord.
  const levels = [...bulletin.levels].sort((a, b) => b.level - a.level);
  return (
    <>
      <dl className="forecast-facts">
        {bulletin.publishedAt !== null && <div><dt>Diffusion</dt><dd>le {moment(bulletin.publishedAt)}, heure de Paris{bulletin.amended ? " (bulletin modifié)" : ""}</dd></div>}
        <div><dt>Validité</dt><dd>jusqu’au {moment(bulletin.validTo)}, heure de Paris</dd></div>
      </dl>
      {bulletin.warning && <p role="alert" className="notice notice-warn"><strong>Avis de Météo-France : {bulletin.warning}</strong></p>}
      {levels.map((level, i) => <LevelLine key={i} {...level} />)}
      <p className="hint">BERA, bulletin d’estimation du risque d’avalanche</p>
      {bulletin.summary && <p>{bulletin.summary}</p>}
      <p className="notice notice-warn">{frAvalanche.avalancheFr.regional}</p>
      <OrientationRose orientations={compassOf(bulletin.aspects)} caption={`Pentes les plus dangereuses : ${bulletin.aspects.join(", ") || "non précisées"}${bulletin.aspectsNote ? ` (${bulletin.aspectsNote})` : ""}`} />
      {bulletin.text && <div className="stack"><h3>Départs spontanés et déclenchements</h3><Lines text={bulletin.text} /></div>}
      <BraSituations situations={bulletin.details?.situations ?? []} />
      {bulletin.stability && <div className="stack"><h3>Stabilité du manteau neigeux</h3><Lines text={bulletin.stability} /></div>}
      {bulletin.trend && (
        <div className="stack">
          <h3>Tendance{bulletin.trend.day !== null && ` pour le ${day(bulletin.trend.day)}`}</h3>
          {bulletin.trend.level !== null && <p><DangerIcon level={bulletin.trend.level} />Degré maximal annoncé : {bulletin.trend.level} sur 5 ({BRA_WORDS[bulletin.trend.level]})</p>}
          {bulletin.trend.text && <Lines text={bulletin.trend.text} />}
        </div>
      )}
      <BraSections bulletin={bulletin} />
    </>
  );
}

const presented = "Présenté par AlpiSafe : textes et tableaux, sans les images ni la météo et l’enneigement des jours passés.";

export function FrenchAvalancheSection({ french, readLabel = "Voir le bulletin du massif" }: { french: FrenchAvalanche; readLabel?: string }) {
  const { massif, choose, step, answer, ask, locate, hint } = french;
  const now = useNow();
  const bulletin = answer?.status === "ok" ? answer.bulletin : null;
  const state = answer?.status === "ok" && bulletin ? braState(bulletin, Math.max(now, answer.receivedAt)) : null;
  const failed = answer?.status === "failed";

  useEffect(() => {
    void locate();
  }, [locate]);

  return (
    <div className="stack">
      <div className="field">
        <label>
          <span>Massif</span>
          <select value={massif ?? ""} onChange={(event) => choose(event.target.value ? Number(event.target.value) : null)}>
          <option value="">Choisir un massif</option>
          {ZONES.map((zone) => (
            <optgroup key={zone} label={zone}>
              {MASSIFS.filter((m) => m.zone === zone).map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}
            </optgroup>
          ))}
          </select>
        </label>
        <small role="status" className="hint">
          {hint === "proposed" ? frAvalanche.avalancheBulletin.proposed : hint === "outside" ? frAvalanche.avalancheBulletin.outside : massif === null ? frAvalanche.avalancheBulletin.pickMassif : ""}
        </small>
      </div>
      {(!answer || state === "expire" || failed) && (
        <p>
          <button type="button" className="button" data-tone={failed ? "moyen" : undefined} disabled={massif === null || step === "asking"} onClick={() => void ask()}>{failed ? frAvalanche.avalancheBulletin.retry : readLabel}</button>{" "}
          <More label="Ce qui part">{frAvalanche.avalancheFr.sent}</More>
        </p>
      )}
      <p role="status" className="hint">{step === "asking" ? frAvalanche.avalancheFr.asking : ""}</p>
      {failed && <p role="alert" className="notice notice-warn">{frAvalanche.avalancheFr.failed}</p>}
      {answer?.status === "none" && <p role="status" className="notice notice-warn">{frAvalanche.avalancheFr.none}</p>}
      {state === "expire" && <p role="status" className="notice notice-warn">{frAvalanche.avalancheFr.expired} Sa validité a pris fin le {moment(bulletin!.validTo)}.</p>}
      {bulletin && state === "valable" && <Valid bulletin={bulletin} />}
      <p><a href={OFFICIAL_BRA} rel="noopener">Lire le BERA sur meteofrance.com</a></p>
      <p className="hint">
        Source : <a href="https://meteofrance.com" rel="noopener">Météo-France (BERA)</a>,{" "}
        <span className="tip-end">
          <a href="https://www.etalab.gouv.fr/licence-ouverte-open-licence" rel="license noopener">Licence Ouverte 2.0</a>.
          {!(bulletin && state === "valable") && <> <More label="Présentation du bulletin">{presented}</More></>}
        </span>
        {bulletin && state === "valable" && ` ${presented}`}
      </p>
    </div>
  );
}
