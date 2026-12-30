"use client";

import Link from "next/link";
import { useEffect, useMemo, useSyncExternalStore, type ReactNode } from "react";
import { localDay } from "@/features/preparation-sorties/logique/parcours/weather-slots";
import { fr } from "@/shared/i18n/fr";
import { frProgramme as t } from "@/shared/i18n/fr-programme";
import { useNow } from "@/shared/hooks/useNow";
import { backOf, bookingText, creditOf, isPastProgramme, limitText, madeText, numbersReadOn, placeCoordinates, readProgramme, telHref, timeText, whenOf, type Programme } from "../logique/programme";
import { RESCUE } from "../logique/secours";
// Pas de chargement à la demande : cette page se relit sans réseau.
import ProgrammeAgenda from "./ProgrammeAgenda";

/** « 18 h 30 » ne se coupe pas en fin de ligne. */
const unbroken = (text: string) => text.replace(" h ", "\u00a0h\u00a0");
const MESSAGES = { vide: t.states.empty, abime: t.states.broken, recent: t.states.newer };

// Un autre lien ouvert dans le même onglet ne recharge pas la page : seul le fragment change.
function subscribe(change: () => void) {
  window.addEventListener("hashchange", change);
  return () => window.removeEventListener("hashchange", change);
}

function Part({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="programme-part">
      <h2>{title}</h2>
      <div>{children}</div>
    </section>
  );
}

function Contact({ name, phone }: Programme["contact"]) {
  if (!name && !phone) return t.notNotedContact;
  const href = telHref(phone);
  return (
    <>
      {name && <span>{name}</span>}
      {href ? <a className="programme-tel" href={href}>{phone}</a> : phone && <span>{phone}</span>}
    </>
  );
}

function Place({ place }: { place: NonNullable<Programme["place"]> }) {
  const credit = creditOf(place);
  return (
    <div className="programme-place">
      <p>{[place.name, place.where].filter(Boolean).join(", ")}</p>
      <p className="hint">{placeCoordinates(place)}</p>
      <p className="hint">{credit.text}</p>
      {credit.links.length > 0 && (
        <p className="programme-links hint">
          {credit.links.map((link) => <a key={link.href} href={link.href} target="_blank" rel="noopener noreferrer">{link.label}</a>)}
        </p>
      )}
    </div>
  );
}

function Read({ programme, weather }: { programme: Programme; weather: boolean }) {
  const now = useNow();
  const { status, title, place, start, contact, access, night, people, kit, triggers, fallback, limit } = programme;
  return (
    <article>
      {status !== "preparation" && <p className="notice notice-warn programme-status">{t.status[status]}</p>}
      <header>
        <h1>{title}</h1>
        <p className="programme-when">{whenOf(programme)}</p>
        {isPastProgramme(programme, localDay(new Date(now))) && <p className="notice notice-warn">{t.past}</p>}
        {place && <Place place={place} />}
      </header>
      <p className="hint">{t.written(madeText(programme.madeAt))}</p>
      {programme.date && <ProgrammeAgenda programme={programme} weather={weather} />}
      <dl className="programme-times">
        <div><dt>{t.departure}</dt><dd>{start ? unbroken(timeText(start)) : t.notNoted}</dd></div>
        <div><dt>{t.back}</dt><dd>{unbroken(backOf(programme))}</dd></div>
        <div><dt>{t.contact}</dt><dd><Contact {...contact} /></dd></div>
      </dl>
      {access && <Part title={t.access}><p>{access}</p></Part>}
      {night && (
        <Part title={t.night}>
          <p>{night.hut || t.hut}</p>
          <p className="hint">{bookingText(night)}</p>
        </Part>
      )}
      {people.length > 0 && <Part title={t.group}><p>{people.join(", ")}</p></Part>}
      {kit.length > 0 && <Part title={t.kit}><ul>{kit.map((item, i) => <li key={i}>{item}</li>)}</ul></Part>}
      {(triggers || fallback || limit) && (
        <Part title={t.plan}>
          {triggers && <><h3>{t.triggers}</h3><p>{triggers}</p></>}
          {fallback && <><h3>{t.fallback}</h3><p>{fallback}</p></>}
          {limit && <><h3>{t.limit}</h3><p>{unbroken(limitText(programme))}</p></>}
        </Part>
      )}
      <Part title={t.sameDay}>
        <p>{t.noForecast}</p>
        {weather && (
          <p className="programme-links">
            <Link href="/fr/meteo">{t.weather}</Link>
            <Link href="/fr/meteo/avalanche">{t.avalanche}</Link>
          </p>
        )}
      </Part>
    </article>
  );
}

const Call = ({ number, where }: { number: string; where: string }) => (
  <a className="programme-tel" href={`tel:${number}`} aria-label={t.late.call(number, where)}>{number}</a>
);

/** Toujours là, lien lu ou non. Sans programme à l'écran, le texte au proche n'aurait rien à désigner. */
function Late({ read }: { read: boolean }) {
  return (
    <section className="programme-late" aria-labelledby="programme-late">
      <h2 id="programme-late">{t.lateTitle}</h2>
      <p>{read ? t.late.text : fr.emergency112}</p>
      <ul>
        {RESCUE.map(({ country, number, exception }) => (
          <li key={country}>
            <span>{country}</span>
            <Call number={number} where={country} />
            {exception && <span className="programme-exception">{exception.place} : <Call number={exception.number} where={`${exception.place}, ${country}`} /></span>}
          </li>
        ))}
      </ul>
      <p className="hint">{t.late.note(numbersReadOn)}</p>
      <details className="more">
        <summary className="button button-quiet button-petit">{t.late.sources}</summary>
        <ul>
          {RESCUE.map(({ country, sources }) => (
            <li key={country}>
              <span>{country}</span>
              <span className="programme-links">
                {sources.map((source) => <a key={source} href={source} target="_blank" rel="noopener noreferrer">{new URL(source).hostname.replace(/^www\./, "")}</a>)}
              </span>
            </li>
          ))}
        </ul>
      </details>
    </section>
  );
}

/** Le serveur ne voit jamais le fragment : il ne rend que la lecture en cours et les numéros. */
export function ProgrammePage({ weather }: { weather: boolean }) {
  const hash = useSyncExternalStore(subscribe, () => window.location.hash, () => null);
  const result = useMemo(() => (hash === null ? null : readProgramme(hash)), [hash]);
  // « Aller au contenu » écrirait #contenu à la place du programme : le focus se déplace, l'adresse reste.
  useEffect(() => {
    const stay = (event: MouseEvent) => {
      if (!(event.target as Element).closest(".skip-link")) return;
      event.preventDefault();
      document.getElementById("contenu")?.focus();
    };
    document.addEventListener("click", stay);
    return () => document.removeEventListener("click", stay);
  }, []);
  return (
    <div className="programme">
      {result?.state === "lu" ? (
        <Read programme={result.programme} weather={weather} />
      ) : (
        <article>
          <h1>{t.meta.title}</h1>
          <p role="status">{result ? MESSAGES[result.state] : t.states.loading}</p>
        </article>
      )}
      <Late read={result?.state === "lu"} />
    </div>
  );
}
