"use client";

import type { ReactNode } from "react";
import { DangerIcon } from "@/features/meteo-avalanches/avalanches/composants/DangerIcon";
import { AltitudeBand } from "@/features/meteo-avalanches/avalanches/composants/AltitudeBand";
import { More } from "@/ui/composants/More";
import { RiskIcon } from "@/ui/composants/RiskIcon";
import { OFFICIAL_BULLETIN as OFFICIAL_EUREGIO_BULLETIN } from "@/features/meteo-avalanches/avalanches/logique/caaml";
import { compassOf } from "@/features/meteo-avalanches/avalanches/logique/common";
import { bulletinAt, bulletinState, OFFICIAL_BULLETIN, type Bulletin, type Rating } from "@/features/meteo-avalanches/avalanches/logique/slf";
import type { Point } from "@/features/meteo-avalanches/meteo/logique/forecast";
import { frAvalanche } from "@/shared/i18n/fr-avalanche";
import type { Avalanche } from "./useAvalanche";
import { OrientationRose } from "@/ui/composants/OrientationRose";
import { useNow } from "@/shared/hooks/useNow";

/** Heure d'Europe centrale (Suisse, Autriche, Italie du Nord) : celle dans laquelle ces bulletins sont écrits. */
const moment = (value: number) =>
  new Intl.DateTimeFormat("fr-CH", { timeZone: "Europe/Zurich", weekday: "short", day: "numeric", month: "long", hour: "2-digit", minute: "2-digit" }).format(value).replace(":", "\u00a0h\u00a0");
const period = (value: string) => (value === "earlier" ? "Début de période" : value === "later" ? "Plus tard dans la période" : null);

const degree = ({ level, word, subdivision }: Rating) => (level === null ? word : `Degré ${level}${subdivision} sur 5 : ${word}`);

/** Textes propres à une source de bulletin EAWS (SLF, Euregio…), pour partager le rendu sans le dupliquer. */
export type AvalancheSource = {
  scope: string;
  button: string;
  timezoneLabel: string;
  texts: { asking: string; failed: string; none: string; outside: string; expired: string; upcoming: string; noRating: string; regional: string };
  official: { href: string; label: string };
  /** Intitulé de la ligne des auteurs, à la place de « Service ». */
  serviceLabel?: string;
  /** Intitulé de l'heure de publication ; absent : elle n'est pas affichée. */
  publishedLabel?: string;
  /** Phrase d'expiration avec les dates de validité, à la place de `texts.expired`. */
  expiredSince?: (from: string, to: string) => string;
  /**
   * Pied de section : `credit` (source) et `licence` se lisent toujours ; `layout` (ce qu'AlpiSafe a changé) se replie tant
   * qu'aucun bulletin n'est affiché. La licence est à part pour que le « i » ne passe pas seul à la ligne.
   */
  footer: (bulletin: Bulletin | null) => { credit: ReactNode; licence: ReactNode; layout: string };
};

export const ccBy = <a href="https://creativecommons.org/licenses/by/4.0/" rel="license noopener">CC BY 4.0</a>;

export const SLF_SOURCE: AvalancheSource = {
  scope: frAvalanche.avalanche.scope,
  button: "Voir le bulletin pour ce point",
  timezoneLabel: "heure suisse",
  texts: frAvalanche.avalanche,
  publishedLabel: "Publié le",
  official: { href: OFFICIAL_BULLETIN, label: "Lire le bulletin officiel" },
  footer: () => ({
    credit: (
      <>
        Source : <a href="https://www.slf.ch" rel="noopener">WSL Institut pour l’étude de la neige et des avalanches SLF</a>, licence{" "}
      </>
    ),
    licence: ccBy,
    layout: "Présenté par AlpiSafe : balisage retiré, sans la carte ni la tendance.",
  }),
};

const EUREGIO_SERVICES = "Services d’alerte avalanches du Tyrol, de la province de Bolzano, de la province de Trente et de Carinthie";

export const EUREGIO_SOURCE: AvalancheSource = {
  scope: frAvalanche.avalancheEuregio.scope,
  button: "Voir le bulletin de l’Euregio pour ce point",
  timezoneLabel: "heure d’Europe centrale",
  texts: frAvalanche.avalancheEuregio,
  publishedLabel: "Publié le",
  official: { href: OFFICIAL_EUREGIO_BULLETIN, label: "Lire le bulletin officiel" },
  footer: (bulletin) => ({
    credit: (
      <>
        Source : {bulletin?.attribution?.length ? bulletin.attribution.map((service) => service.name).join(" et ") : EUREGIO_SERVICES},{" "}
        <a href={OFFICIAL_EUREGIO_BULLETIN} rel="noopener">avalanche.report</a>, licence{" "}
      </>
    ),
    licence: ccBy,
    layout: frAvalanche.avalancheEuregio.layout,
  }),
};

function Valid({ bulletin, source }: { bulletin: Bulletin; source: AvalancheSource }) {
  return (
    <>
      <dl className="forecast-facts">
        {bulletin.attribution && bulletin.attribution.length > 0 && (
          <div><dt>{source.serviceLabel ?? "Service"}</dt><dd>{bulletin.attribution.map((service) => service.name).join(" et ")}</dd></div>
        )}
        {source.publishedLabel && bulletin.publishedAt !== null && <div><dt>{source.publishedLabel}</dt><dd>{moment(bulletin.publishedAt)}</dd></div>}
        <div><dt>Zone</dt><dd>{bulletin.regions.join(", ") || "non nommée"}</dd></div>
        <div><dt>Validité</dt><dd>Valable du {moment(bulletin.validFrom)} au {moment(bulletin.validTo)}, {source.timezoneLabel}</dd></div>
        {bulletin.nextUpdate !== null && <div><dt>Prochaine édition</dt><dd>annoncée le {moment(bulletin.nextUpdate)}</dd></div>}
      </dl>
      {bulletin.summary && <p>{bulletin.summary}</p>}
      {bulletin.ratings.length === 0 && <p><strong>{source.texts.noRating}</strong></p>}
      {bulletin.ratings.map((rating, i) => (
        <p key={i} className="danger-level"><DangerIcon level={rating.level} /><span><strong>{degree(rating)}</strong>{rating.elevation && <small>{rating.elevation}</small>}{period(rating.period) && <small>{period(rating.period)}</small>}</span><AltitudeBand elevation={rating.elevation} /></p>
      ))}
      <p className="notice notice-warn">{source.texts.regional}</p>
      {bulletin.problems.length > 0 && (
        <ul className="avalanche-problems">
          {bulletin.problems.map((problem, i) => (
            <li key={i}>
              <strong><RiskIcon name={problem.type} />{problem.label}</strong>
              {period(problem.period) && <span>{period(problem.period)}</span>}
              <span><AltitudeBand elevation={problem.elevation} />Altitudes : {problem.elevation ?? "non précisées"}</span>
              <OrientationRose orientations={compassOf(problem.aspects)} caption={`Orientations : ${problem.aspects.join(", ") || "non précisées"}`} />
              {problem.text && <p>{problem.text}</p>}
            </li>
          ))}
        </ul>
      )}
      {bulletin.sections?.map((section, i) => (
        <div key={i} className="stack"><h3>{section.heading}</h3><p>{section.text}</p></div>
      ))}
    </>
  );
}

export function AvalancheSection({ avalanche, point, source = SLF_SOURCE }: { avalanche: Avalanche; point: Point; source?: AvalancheSource }) {
  const { step, shown, ask } = avalanche;
  const now = useNow();
  const bulletin = shown && bulletinAt(shown.bulletins, point);
  const state = bulletin && bulletinState(bulletin, Math.max(now, shown.receivedAt));
  const footer = source.footer(bulletin);
  const showing = !!bulletin && state !== "expire";

  return (
    <div className="stack">
      {step === "failed" && (
        <div className="stack">
          <p role="alert" className="notice notice-warn">{source.texts.failed}</p>
          <p><button type="button" className="button" data-tone="moyen" onClick={() => void ask()}>{frAvalanche.avalancheBulletin.retry}</button></p>
        </div>
      )}
      {step !== "failed" && (!shown || state === "expire") && (
        <p>
          <button type="button" className="button" disabled={step === "asking"} onClick={() => void ask()}>{source.button}</button>{" "}
          <More label="Ce qui part">{source.scope}</More>
        </p>
      )}
      <p role="status" className="hint">{step === "asking" ? source.texts.asking : ""}</p>
      {shown && shown.bulletins.length === 0 && <p role="status" className="notice notice-warn">{source.texts.none}</p>}
      {shown && shown.bulletins.length > 0 && !bulletin && <p role="status" className="notice notice-warn">{source.texts.outside}</p>}
      {state === "expire" && (
        <p role="status" className="notice notice-warn">
          {source.expiredSince?.(moment(bulletin!.validFrom), moment(bulletin!.validTo)) ?? `${source.texts.expired} Sa validité a pris fin le ${moment(bulletin!.validTo)}.`}
        </p>
      )}
      {state === "a-venir" && <p role="status" className="notice notice-warn">{source.texts.upcoming}</p>}
      {bulletin && state !== "expire" && <Valid bulletin={bulletin} source={source} />}
      <p><a href={source.official.href} rel="noopener">{source.official.label}</a></p>
      <p className="hint">
        {footer.credit}
        <span className="tip-end">
          {footer.licence}.{!showing && <> <More label="Présentation du bulletin">{footer.layout}</More></>}
        </span>
        {showing && ` ${footer.layout}`}
      </p>
    </div>
  );
}
