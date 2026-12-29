"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { checkFollow } from "@/features/alertes/logique/changes";
import type { SavedOuting } from "@/features/preparation-sorties/logique/sortie/saved";
import { frCompte } from "@/shared/i18n/fr-compte";
import { panelHref, SAVED_PARAM } from "@/features/carte/logique/panel-tab";
import { getFollows, setFollow, stopFollow, useFollows } from "@/features/alertes/donnees/follow-store";
import { useSavedOutings } from "@/features/preparation-sorties/donnees/outing-store";

const t = frCompte.alerts;
/** Au plus une comparaison par sortie toutes les 30 minutes : revenir sur l'onglet ne relance pas tout. */
const CHECK_EVERY_MS = 30 * 60_000;

/** Jour local de l'appareil, comme `today()` ailleurs dans l'application. */
const localDay = (now: number) => new Date(now - new Date(now).getTimezoneOffset() * 60_000).toISOString().slice(0, 10);
let running = false;

/** Compare chaque sortie suivie à son dernier instantané. Rien ne tourne hors de la page ouverte. */
async function checkAll(ids: Array<{ id: string; outing: SavedOuting }>) {
  if (running || navigator.onLine === false) return;
  running = true;
  try {
    const { observeOuting } = await import("@/features/alertes/donnees/follow-observe");
    for (const { id, outing } of ids) {
      const entry = getFollows()[id];
      if (!entry || Date.now() - entry.checkedAt < CHECK_EVERY_MS) continue;
      const now = Date.now();
      const next = checkFollow({ ...entry, title: outing.title }, await observeOuting(outing, entry.massif ?? null), { today: localDay(now), now });
      if (getFollows()[id]) setFollow(id, next);
    }
  } finally {
    running = false;
  }
}

export default function FollowAlerts() {
  const follows = useFollows();
  const pathname = usePathname();
  const [closed, setClosed] = useState(false);
  const { status, outings } = useSavedOutings();

  useEffect(() => {
    if (status !== "ready") return;
    // Une sortie supprimée, annulée ou faite n'est plus suivie.
    for (const id of Object.keys(getFollows())) {
      const outing = outings.find((item) => item.id === id);
      if (!outing || outing.status === "annulee" || outing.status === "faite") stopFollow(id);
    }
    const due = () => {
      const list = outings.filter((outing) => getFollows()[outing.id]).map((outing) => ({ id: outing.id, outing }));
      if (list.length) void checkAll(list);
    };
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
      <Link href={`${panelHref("sortie")}&${SAVED_PARAM}=${encodeURIComponent(alerts[0][0])}`} className="button">{t.bannerView}</Link>
      <button type="button" className="button button-quiet button-rond" onClick={() => setClosed(true)} aria-label={t.bannerClose}>×</button>
    </div>
  );
}
