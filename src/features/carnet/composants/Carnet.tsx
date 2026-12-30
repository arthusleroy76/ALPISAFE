"use client";

import Link from "next/link";
import { useState } from "react";
import { useShownFollow } from "@/features/alertes/composants/follow-focus";
import { useFollows } from "@/features/alertes/donnees/follow-store";
import { arrange, byModified } from "@/features/carnet/logique/classement";
import { useSavedOutings } from "@/features/preparation-sorties/donnees/outing-store";
import { localDay } from "@/features/preparation-sorties/logique/parcours/weather-slots";
import type { SavedOuting } from "@/features/preparation-sorties/logique/sortie/saved";
import { fr } from "@/shared/i18n/fr";
import { frCarnet as t } from "@/shared/i18n/fr-carnet";
import { CopySection } from "./CopySection";
import { OutingRow } from "./OutingRow";
import { useCarnet, type CarnetActions } from "./useCarnet";

/**
 * Une seule liste, la dernière modification en tête. L'ordre est celui de l'arrivée sur la page : écrire une note ne
 * déplace pas la ligne sous les doigts. Une préparation nouvelle s'ajoute en tête.
 */
function Outings({ outings, actions }: { outings: SavedOuting[]; actions: CarnetActions }) {
  // La liste n'est lue que dans le navigateur : « aujourd'hui » est celui de l'appareil.
  const today = localDay(new Date());
  const { next, past, upcoming } = arrange(outings, today);
  const [order, setOrder] = useState<string[]>([]);
  const added = byModified(outings).map(({ id }) => id).filter((id) => !order.includes(id));
  if (added.length) setOrder([...added, ...order]);
  if (!outings.length) return null;
  return (
    <ul className="carnet-list" aria-label={t.title}>
      {order.flatMap((id) => outings.find((outing) => outing.id === id) ?? []).map((outing) => (
        <OutingRow key={`${outing.id}:${outing.status}`} outing={outing} today={today} actions={actions} next={outing.id === next?.id} past={past.includes(outing)} upcoming={upcoming.includes(outing)} />
      ))}
    </ul>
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
