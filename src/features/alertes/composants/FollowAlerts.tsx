"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import type { SavedOuting } from "@/features/preparation-sorties/logique/sortie/saved";
import { frCompte } from "@/shared/i18n/fr-compte";
import { SAVED_PARAM, SHOW_FOLLOW_EVENT } from "@/features/carte/logique/panel-tab";
import { getFollows, setFollow, stopFollow, useFollows } from "@/features/alertes/donnees/follow-store";
import { restarted, settle, snapshotBasis } from "@/features/alertes/logique/point";
import { localDay } from "@/features/preparation-sorties/logique/parcours/weather-slots";
import { getOuting, useSavedOutings } from "@/features/preparation-sorties/donnees/outing-store";

const t = frCompte.alerts;
/** Au plus une comparaison par sortie toutes les 30 minutes : revenir sur l'onglet ne relance pas tout. */
const CHECK_EVERY_MS = 30 * 60_000;

let running = false;
/** Demandé pendant qu'une comparaison tournait : on repasse ensuite. */
let again = false;

/**
 * Range le suivi puis compare chaque sortie suivie à son dernier instantané. Les sorties sont relues sur l'appareil :
 * la liste d'un onglet peut dater. Rien ne tourne hors de la page ouverte.
 */
async function checkAll() {
  // Avant le réseau et même pendant une comparaison : un changement de lieu retire tout de suite l'ancienne alerte.
  const followed: Array<{ id: string; outing: SavedOuting }> = [];
  for (const id of Object.keys(getFollows())) {
    let outing: SavedOuting | null;
    try {
      outing = await getOuting(id);
    } catch (error) {
      console.warn("Sortie suivie illisible", error);
      continue;
    }
    // Une sortie supprimée, annulée ou faite n'est plus suivie.
    if (!outing || outing.status === "annulee" || outing.status === "faite") {
      stopFollow(id);
      continue;
    }
    const entry = getFollows()[id];
    const reset = entry && restarted(entry, outing, Date.now());
    if (reset) setFollow(id, reset);
    // Un suivi noté avant les repères reçoit le sien tout de suite : un changement de trace se verra même avant la comparaison.
    else if (entry && !entry.basis) setFollow(id, { ...entry, basis: snapshotBasis(outing) });
    followed.push({ id, outing });
  }
  if (running) {
    again = true;
    return;
  }
  if (navigator.onLine === false) return;
  running = true;
  try {
    const { observeOuting } = await import("@/features/alertes/donnees/follow-observe");
    for (const { id, outing } of followed) {
      const entry = getFollows()[id];
      if (!entry || Date.now() - entry.checkedAt < CHECK_EVERY_MS) continue;
      const asked = { followedAt: entry.followedAt, massif: entry.massif ?? null, basis: snapshotBasis(outing) };
      const observation = await observeOuting(outing, asked.massif);
      const current = getFollows()[id];
      const now = Date.now();
      const next = settle(current && { ...current, title: outing.title }, asked, observation, { today: localDay(new Date(now)), now });
      if (next) setFollow(id, next);
    }
  } finally {
    running = false;
    if (again) {
      again = false;
      void checkAll();
    }
  }
}

export default function FollowAlerts() {
  const follows = useFollows();
  const pathname = usePathname();
  const [closed, setClosed] = useState(false);
  const { status, outings } = useSavedOutings();

  useEffect(() => {
    if (status !== "ready") return;
    const due = () => void checkAll();
    due();
    const onVisible = () => document.visibilityState === "visible" && due();
    document.addEventListener("visibilitychange", onVisible);
    return () => document.removeEventListener("visibilitychange", onVisible);
  }, [status, outings]);

  const alerts = Object.entries(follows).filter(([, entry]) => entry.alert);
  // Rien sur l'accueil : il reste tel qu'il est. La comparaison, elle, a eu lieu.
  if (alerts.length === 0 || closed || /^\/fr\/?$/.test(pathname)) return null;
  return (
    <div
      className="follow-banner" role="status" aria-live="polite" data-testid="follow-banner"
      onKeyDown={(event) => event.key === "Escape" && setClosed(true)}
    >
      <p>{t.bannerCount(alerts.length)}<span className="follow-banner-tail">{t.bannerTail}</span></p>
      {/* Déjà sur la page, l'adresse ne suffit pas : la liste est prévenue. */}
      <Link
        href={`/fr/sorties?${SAVED_PARAM}=${encodeURIComponent(alerts[0][0])}`} className="button" prefetch={false} scroll={false}
        onClick={() => window.dispatchEvent(new CustomEvent(SHOW_FOLLOW_EVENT, { detail: alerts[0][0] }))}
      >
        {t.bannerView}
      </Link>
      <button type="button" className="button button-quiet button-rond" onClick={() => setClosed(true)} aria-label={t.bannerClose}>×</button>
    </div>
  );
}
