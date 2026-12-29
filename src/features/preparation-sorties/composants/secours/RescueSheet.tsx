"use client";

/** La fiche de secours, la même en ligne, sur papier et sans réseau. Aucune dépendance au parcours. */
import { Fragment, useState, type ReactNode } from "react";
import type { SavedOuting } from "@/features/preparation-sorties/logique/sortie/saved";
import { hasContact } from "@/features/preparation-sorties/logique/secours/contact";
import { areaKey } from "@/features/preparation-sorties/logique/secours/area";
import { callFacts, familyMessage, worryOf, worryText, type Fact } from "@/features/preparation-sorties/logique/secours/fiche";
import { longDate } from "@/features/meteo-avalanches/meteo/logique/briefing";
import { numbersFor } from "@/features/preparation-sorties/logique/secours/numbers";
import { frSecours as t } from "@/shared/i18n/fr-secours";
import "./rescue.css";

function Facts({ facts }: { facts: Fact[] }) {
  return (
    <dl className="prep-facts">
      {facts.map((fact) => (
        <div key={fact.label}><dt>{fact.label}</dt><dd>{fact.text}</dd></div>
      ))}
    </dl>
  );
}

function Message({ text }: { text: string }) {
  const [said, setSaid] = useState("");
  const canShare = typeof navigator !== "undefined" && typeof navigator.share === "function";
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text);
      setSaid(t.send.copied);
    } catch {
      setSaid(t.send.failed);
    }
  };
  const share = async () => {
    setSaid("");
    try {
      await navigator.share({ text });
    } catch (error) {
      // Menu refermé par la personne : rien à dire.
      if ((error as Error).name !== "AbortError") await copy();
    }
  };
  return (
    <div className="prep-print prep-rescue-send">
      <details>
        <summary>{t.send.read}</summary>
        <p className="prep-line-text">{text}</p>
      </details>
      <div className="row">
        {canShare && <button type="button" className="button" onClick={() => void share()}>{t.send.share}</button>}
        <button type="button" className="button" onClick={() => void copy()}>{t.send.copy}</button>
      </div>
      <p className="hint">{t.send.nothing}</p>
      <p role="status" className="hint">{said}</p>
    </div>
  );
}

/** Sans lien sur la feuille en lecture seule : la source garde son nom, en texte. */
function Source({ linked, href, children }: { linked: boolean; href: string; children: string }) {
  return linked ? <a href={href} rel="noopener" target="_blank">{children}</a> : <span>{children}</span>;
}

export function RescueSheet({ outing, at, linked, form }: { outing: SavedOuting; at: number; linked: boolean; form?: ReactNode }) {
  const rescue = outing.prep?.rescue;
  // Des zones lues pour une autre trace ou un autre lieu ne valent plus.
  const zones = rescue?.area && rescue.area.key === areaKey(outing) ? rescue.area.zones : [];
  const numbers = numbersFor(zones);
  const contact = [rescue?.name.trim(), rescue?.phone.trim()].filter(Boolean).join(", ");
  const means = rescue?.means.map((id) => t.meansLabels[id]).join(", ");
  // Faite ou annulée : plus de fiche, mais le proche se relit et s'efface.
  if (outing.status === "faite" || outing.status === "annulee") {
    return hasContact(rescue) ? (
      <section className="prep-part prep-rescue" aria-labelledby="prep-rescue">
        <h2 id="prep-rescue">{t.mine.contact}</h2>
        <div className="stack">
          <p>{contact}</p>
          {form}
        </div>
      </section>
    ) : null;
  }
  const worry = worryOf(outing);
  return (
    <section className="prep-part prep-rescue" aria-labelledby="prep-rescue">
      <h2 id="prep-rescue">{t.title}</h2>
      <div className="stack">
        <p className="hint">{t.intro}</p>
        {form}
        {worry.ignored && <p className="notice notice-warn">{t.dayIgnored[worry.ignored](longDate(rescue!.worryDay))}</p>}
        {worry.missingDay && <p className="notice notice-warn">{t.dayMissing}</p>}
        {worry.early && <p className="notice notice-warn">{t.early}</p>}
        <h3>{t.numbers.title}</h3>
        {numbers.unknown && <p>{t.numbers.unknown}</p>}
        <ul className="prep-numbers">
          {numbers.rows.map((row) => (
            <li key={row.country}>
              <p><strong>{row.country} : {row.text}</strong></p>
              <p className="prep-links">
                {row.numbers.map((number) => <a key={number} href={`tel:${number}`}>Appeler le {number}</a>)}
                <Source linked={linked} href={row.sources[0]}>{linked ? t.numbers.source(row.country) : t.numbers.sourceName(new URL(row.sources[0]).hostname.replace(/^www\./, ""))}</Source>
              </p>
            </li>
          ))}
        </ul>
        {numbers.deaf && <p>{t.numbers.deaf}</p>}
        <p>{t.abroadHead} {t.abroad}{zones.includes("suisse") && ` ${t.abroadSwiss}`}</p>
        <p className="hint">{t.numbers.read}{` ${t.numbers.limits}`}</p>
        <h3>{t.facts.title}</h3>
        <Facts facts={callFacts(outing)} />
        <p>{t.facts.planned}</p>
        <h3>{t.advice.title}</h3>
        <ul className="prep-advice">
          {t.advice.items.map((item) => (
            <li key={item.text}>
              {item.text}{" "}
              <span className="hint">
                D’après {item.from.map((id, i) => (
                  <Fragment key={id}>
                    {i > 0 && ", "}
                    <Source linked={linked} href={t.advice.sources[id].url}>{t.advice.sources[id].name}</Source>
                  </Fragment>
                ))}
              </span>
            </li>
          ))}
        </ul>
        <p className="hint">{t.advice.limit} {t.advice.readOn}</p>
        <p>{t.noPromise}</p>
        <h3>{t.mine.title}</h3>
        <Facts facts={[
          { label: t.mine.contact, text: contact || t.mine.none },
          { label: t.mine.means, text: means || t.mine.none },
          { label: t.mine.worry, text: worryText(outing) ?? t.mine.none },
        ]} />
        <Message text={familyMessage(outing, zones, new Date(at))} />
      </div>
    </section>
  );
}
