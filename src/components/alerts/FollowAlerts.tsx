"use client";

import { useEffect } from "react";
import { checkFollow, type Change } from "@/domain/alerts/changes";
import type { SavedOuting } from "@/domain/outing/saved";
import { fr } from "@/i18n/fr";
import { getFollows, setFollow, stopFollow, useFollows } from "@/lib/follow-store";
import { useSavedOutings } from "@/lib/outing-store";

const t = fr.alerts;
/** Au plus une comparaison par sortie toutes les 30 minutes : revenir sur l'onglet ne relance pas tout. */
const CHECK_EVERY_MS = 30 * 60_000;

const dateFormat = new Intl.DateTimeFormat("fr-FR", { dateStyle: "short" });
const hourFormat = new Intl.DateTimeFormat("fr-FR", { hour: "2-digit", minute: "2-digit" });
const dayLabel = new Intl.DateTimeFormat("fr-FR", { weekday: "long", day: "numeric", month: "long" });
const figure = new Intl.NumberFormat("fr-FR", { maximumFractionDigits: 1 });

/** Jour local de l'appareil, comme `today()` ailleurs dans l'application. */
const localDay = (now: number) => new Date(now - new Date(now).getTimezoneOffset() * 60_000).toISOString().slice(0, 10);
const at = (time: number) => `le ${dateFormat.format(time)} à ${hourFormat.format(time).replace(":", " h ")}`;

function describe(change: Change): string {
  if (change.kind === "bulletin") {
    return change.publishedAt === null ? t.bulletinNoDate(change.source) : t.bulletin(change.source, at(change.publishedAt));
  }
  const value = (n: number) => `${figure.format(n).replace("-", "−")} ${t.units[change.metric]}`;
  return t.forecast(dayLabel.format(new Date(`${change.day}T12:00:00`)), t.metrics[change.metric], value(change.before), value(change.after), at(change.askedAt));
}

let running = false;

/** Compare chaque sortie suivie à son dernier instantané. Rien ne tourne hors de la page ouverte. */
async function checkAll(ids: Array<{ id: string; outing: SavedOuting }>) {
  if (running || navigator.onLine === false) return;
  running = true;
  try {
    const { observeOuting } = await import("@/lib/follow-observe");
    for (const { id, outing } of ids) {
      const entry = getFollows()[id];
      if (!entry || Date.now() - entry.checkedAt < CHECK_EVERY_MS) continue;
      const now = Date.now();
      const next = checkFollow({ ...entry, title: outing.title }, await observeOuting(outing), { today: localDay(now), now });
      if (getFollows()[id]) setFollow(id, next);
    }
  } finally {
    running = false;
  }
}

export default function FollowAlerts() {
  const follows = useFollows();
  const { status, outings } = useSavedOutings();

  useEffect(() => {
    if (status !== "ready") return;
    // Une sortie supprimée ou annulée n'est plus suivie.
    for (const id of Object.keys(getFollows())) {
      const outing = outings.find((item) => item.id === id);
      if (!outing || outing.status === "annulee") stopFollow(id);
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
  if (alerts.length === 0) return null;
  return (
    <section aria-label={t.regionLabel} className="follow-alerts">
      {alerts.map(([id, entry]) => (
        <div key={id} className="notice notice-warn stack" role="status" data-testid="follow-alert">
          <p><strong>{entry.title}</strong> : {t.changedSince}</p>
          <ul>{entry.alert!.changes.map((change, index) => <li key={index}>{describe(change)}</li>)}</ul>
          <div className="row">
            <button type="button" className="button" onClick={() => setFollow(id, { ...entry, alert: null })}>{t.dismiss}</button>
            <button type="button" className="button button-quiet" onClick={() => stopFollow(id)}>{t.stop}</button>
          </div>
        </div>
      ))}
    </section>
  );
}
