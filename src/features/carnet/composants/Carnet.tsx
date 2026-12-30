"use client";

import Link from "next/link";
import { useShownFollow } from "@/features/alertes/composants/follow-focus";
import { useFollows } from "@/features/alertes/donnees/follow-store";
import { arrange } from "@/features/carnet/logique/classement";
import { useSavedOutings } from "@/features/preparation-sorties/donnees/outing-store";
import { localDay } from "@/features/preparation-sorties/logique/parcours/weather-slots";
import type { SavedOuting } from "@/features/preparation-sorties/logique/sortie/saved";
import { fr } from "@/shared/i18n/fr";
import { frCarnet as t } from "@/shared/i18n/fr-carnet";
import { CopySection } from "./CopySection";
import { NextOuting } from "./NextOuting";
import { OutingRow } from "./OutingRow";
import { useCarnet, type CarnetActions } from "./useCarnet";

type ListProps = { id: string; outings: SavedOuting[]; today: string; actions: CarnetActions; past?: boolean; upcoming?: boolean };

const Rows = ({ id, outings, ...row }: ListProps) => (
  <ul className="carnet-list" aria-labelledby={id}>
    {outings.map((outing) => <OutingRow key={outing.id} outing={outing} {...row} />)}
  </ul>
);

/** Une partie vide n'apparaît pas. */
function Group({ title, ...list }: ListProps & { title: string }) {
  if (!list.outings.length) return null;
  return (
    <section className="carnet-group" aria-labelledby={list.id}>
      <h2 id={list.id} className="carnet-kicker">{title}</h2>
      <Rows {...list} />
    </section>
  );
}

function Outings({ outings, actions }: { outings: SavedOuting[]; actions: CarnetActions }) {
  // La liste n'est lue que dans le navigateur : « aujourd'hui » est celui de l'appareil.
  const today = localDay(new Date());
  const { next, past, upcoming, someday, done, cancelled } = arrange(outings, today);
  const shared = { today, actions };
  return (
    <>
      {next && <NextOuting key={next.id} outing={next} {...shared} />}
      <Group id="carnet-past" title={t.groups.past} outings={past} past {...shared} />
      <Group id="carnet-upcoming" title={t.groups.upcoming} outings={upcoming} upcoming {...shared} />
      <Group id="carnet-someday" title={t.groups.someday} outings={someday} {...shared} />
      <Group id="carnet-done" title={t.groups.done(done.length)} outings={done} {...shared} />
      {cancelled.length > 0 && (
        <details className="carnet-group">
          <summary id="carnet-cancelled" className="carnet-kicker">{t.groups.cancelled(cancelled.length)}</summary>
          <Rows id="carnet-cancelled" outings={cancelled} {...shared} />
        </details>
      )}
    </>
  );
}

export function Carnet() {
  const { status, outings } = useSavedOutings();
  const actions = useCarnet();
  const { said, message } = actions;
  useShownFollow(outings, useFollows());
  return (
    <article className="carnet">
      <h1>{t.title}</h1>
      <p ref={message} tabIndex={-1} role="status" className={said && !said.failed ? "carnet-said" : "sr-only"}>{said && !said.failed ? said.text : ""}</p>
      {said?.failed && <p role="alert" className="notice notice-warn">{said.text}</p>}
      {status === "loading" && <p className="carnet-meta">{t.reading}</p>}
      {status === "error" && <p role="alert" className="notice notice-warn">{fr.saved.unreadable}</p>}
      {status === "ready" && outings.length === 0 && <p>{t.empty}</p>}
      {status !== "loading" && outings.length === 0 && (
        <p><Link className="button button-primary" data-tone="valide" href="/fr/preparer" prefetch={false}>{t.prepare}</Link></p>
      )}
      {status === "ready" && (
        <>
          <Outings outings={outings} actions={actions} />
          <CopySection outings={outings} />
        </>
      )}
    </article>
  );
}
