"use client";

import Link from "next/link";
import { useId, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { ForecastTable } from "@/features/preparation-sorties/composants/relecture/ForecastCopy";
import { bulletinPlan, replaceBulletin, type BulletinPlan } from "@/features/preparation-sorties/logique/parcours/add-bulletin";
import { openInPrep } from "@/features/preparation-sorties/logique/parcours/draft";
import { basisOf, prepHref, type WeatherCopy } from "@/features/preparation-sorties/logique/parcours/prep";
import { momentText, prepStates, whenText } from "@/features/preparation-sorties/logique/parcours/states";
import { copyForDay } from "@/features/preparation-sorties/logique/parcours/weather-slots";
import type { SavedOuting } from "@/features/preparation-sorties/logique/sortie/saved";
import { longDate } from "@/features/meteo-avalanches/meteo/logique/briefing";
import { fr } from "@/shared/i18n/fr";
import { meteoTexts } from "@/shared/i18n/fr-meteo";
import { getOuting, useSavedOutings, writeOuting } from "@/features/preparation-sorties/donnees/outing-store";
import { fetchForecast } from "@/features/meteo-avalanches/meteo/donnees/weather";

const t = meteoTexts.add;
type Ask = Extract<BulletinPlan, { status: "ask" }>;
type Step =
  | { name: "idle" | "asking" | "moved" | "unsaved" | "saved" }
  | { name: "trouble"; status: "busy" | "failed" }
  | { name: "uncovered"; day: string }
  | { name: "ready"; plan: Ask; askedAt: number; copy: WeatherCopy };

function Offer({ outing }: { outing: SavedOuting }) {
  const [step, setStep] = useState<Step>({ name: "idle" });
  /** Seule la dernière demande a le droit de s'afficher ; changer de sortie remonte le composant. */
  const latest = useRef(0);
  const box = useRef<HTMLDivElement>(null);
  const preview = useRef<HTMLDivElement>(null);
  const fresh = useRef<HTMLDivElement>(null);
  const request = useRef<HTMLButtonElement>(null);
  const openLink = useRef<HTMLAnchorElement>(null);
  const opened = openInPrep(outing);
  const read = opened.prep?.weather.read ?? null;
  const plan = bulletinPlan(opened, new Date());
  const keptId = useId();
  const newId = useId();
  const keptLine = read ? t.keptAt(momentText(read.askedAt), longDate(read.day)) : t.keptNone;

  /**
   * Le bouton utilisé disparaît : le focus va à ce qui le remplace, sauf si la personne est partie ailleurs dans la page.
   * Empilée sous la prévision gardée, la nouvelle serait hors de l'écran : la page défile jusqu'à elle.
   */
  const show = (next: Step) => {
    const active = document.activeElement;
    const follow = !active || active === document.body || !!box.current?.contains(active);
    flushSync(() => setStep(next));
    if (!follow) return;
    (preview.current ?? openLink.current ?? request.current)?.focus({ preventScroll: next.name === "ready" });
    fresh.current?.scrollIntoView({ block: "nearest" });
  };

  const ask = async (wanted: Ask) => {
    const asked = (latest.current += 1);
    setStep({ name: "asking" });
    const answer = await fetchForecast(wanted.point);
    if (asked !== latest.current) return;
    if (answer.status !== "ok") {
      show({ name: "trouble", status: answer.status });
      return;
    }
    const copy = copyForDay(answer, wanted.day);
    show(copy ? { name: "ready", plan: wanted, askedAt: answer.askedAt, copy } : { name: "uncovered", day: wanted.day });
  };

  /** La sortie est relue juste avant d'écrire : un autre écran a pu la changer depuis la demande. */
  const confirm = async ({ plan: wanted, askedAt, copy }: Extract<Step, { name: "ready" }>) => {
    try {
      const fresh = await getOuting(outing.id);
      const next = fresh && replaceBulletin(openInPrep(fresh), wanted, askedAt, copy);
      const written = next && (await writeOuting(next, fresh));
      show({ name: written ? "saved" : "moved" });
    } catch (error) {
      console.warn("Bulletin non enregistré", error);
      show({ name: "unsaved" });
    }
  };

  /** Sans prévision gardée, il n’y a rien dont dire qu’elle est restée en place. */
  const unchanged = read ? ` ${t.unchanged}` : "";

  return (
    <div className="stack" ref={box}>
      {!(step.name === "ready" && read) && <p>{keptLine}</p>}
      {plan.status === "no-place" && <p>{t.noPlace} <Link href={prepHref("lieu", outing.id)} prefetch={false}>{t.addPlace}</Link></p>}
      {plan.status === "past" && <p className="notice">{t.past}{unchanged}</p>}
      {plan.status === "beyond" && <p className="notice">{t.beyond(longDate(plan.readableFrom))}{unchanged}</p>}
      {step.name === "ready" ? (
        <>
          <div className="meteo-preview" ref={preview} role="group" aria-label={t.preview} tabIndex={-1}>
            {read && (
              <div className="stack" role="group" aria-labelledby={keptId}>
                <p id={keptId}>{keptLine}</p>
                {prepStates(opened).meteo.reasons.map((reason) => <p key={reason} className="notice notice-warn">{reason}</p>)}
                {/* Sans base, rien ne dit pour quel lieu la copie a été faite : elle n'est pas montrée. */}
                {read.copy && opened.prep?.basis.meteo ? (
                  <div className="prep-copy"><ForecastTable copy={read.copy} day={read.day} /></div>
                ) : (
                  <p>{read.copy ? t.unknownPlace : t.notKept}</p>
                )}
              </div>
            )}
            <div className="stack" ref={fresh} role="group" aria-labelledby={newId}>
              <p id={newId}>{t.newAt(momentText(step.askedAt), longDate(step.plan.day))}</p>
              <div className="prep-copy"><ForecastTable copy={step.copy} day={step.plan.day} /></div>
            </div>
          </div>
          <p className="notice notice-warn">{fr.weather.limits}</p>
          {opened.prep?.place?.kind === "massif" && <p className="hint">{fr.prepare.weather.massif}</p>}
          <div className="row">
            <button type="button" className="button button-primary" data-tone={read ? "moyen" : "valide"} onClick={() => void confirm(step)}>{read ? t.replace : t.append}</button>
            <button type="button" className="button" data-tone={read ? "valide" : "danger"} onClick={() => show({ name: "idle" })}>{read ? t.keepOld : t.discard}</button>
          </div>
        </>
      ) : (
        plan.status === "ask" && step.name !== "saved" && (
          <div className="row">
            <button ref={request} type="button" className="button" disabled={step.name === "asking"} onClick={() => void ask(plan)}>{read ? t.askNewer : t.ask}</button>
          </div>
        )
      )}
      <p role="status" className="hint">{step.name === "asking" ? fr.prepare.weather.asking : step.name === "ready" ? t.ready : step.name === "saved" ? t.saved : ""}</p>
      {step.name === "saved" && <p><Link ref={openLink} href={prepHref("meteo", outing.id)} prefetch={false}>{t.open}</Link></p>}
      {step.name === "trouble" && <p role="alert" className="notice notice-warn">{fr.weather.notices[step.status]}{unchanged}</p>}
      {step.name === "uncovered" && <p role="alert" className="notice notice-warn">{t.uncovered(longDate(step.day))}{unchanged}</p>}
      {step.name === "moved" && <p role="alert" className="notice notice-warn">{t.moved}</p>}
      {step.name === "unsaved" && <p role="alert" className="notice notice-warn">{t.unsaved}{unchanged}</p>}
    </div>
  );
}

export function AddToOuting() {
  const { outings, status } = useSavedOutings();
  const [id, setId] = useState("");
  const outing = outings.find((item) => item.id === id);
  if (status === "loading") return null;
  return (
    <section className="stack meteo-add" aria-labelledby="meteo-add-title">
      <h2 id="meteo-add-title">{t.title}</h2>
      {status === "error" && <p role="alert" className="notice notice-warn">{fr.prepare.unreadable}</p>}
      {status === "ready" && !outings.length && <p>{t.none} <Link href="/fr/preparer" prefetch={false}>{t.prepare}</Link></p>}
      {outings.length > 0 && (
        <>
          <p className="hint">{t.intro}</p>
          <div className="field">
            <label>
              {t.outing}
              <select value={id} onChange={(event) => setId(event.target.value)}>
                <option value="">{t.chooseOuting}</option>
                {outings.map((item) => <option key={item.id} value={item.id}>{[item.title, whenText(basisOf(item).when)].filter(Boolean).join(" · ")}</option>)}
              </select>
            </label>
          </div>
        </>
      )}
      {outing && <Offer key={outing.id} outing={outing} />}
    </section>
  );
}
