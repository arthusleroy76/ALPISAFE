"use client";

import type { Change, FollowEntry } from "@/features/alertes/logique/follow-entry";
import { frAlertes as t } from "@/shared/i18n/fr-alertes";

const dateFormat = new Intl.DateTimeFormat("fr-FR", { dateStyle: "short" });
const hourFormat = new Intl.DateTimeFormat("fr-FR", { hour: "2-digit", minute: "2-digit" });
const dayLabel = new Intl.DateTimeFormat("fr-FR", { weekday: "long", day: "numeric", month: "long" });
const figure = new Intl.NumberFormat("fr-FR", { maximumFractionDigits: 1 });

export const moment = (time: number) => `${dateFormat.format(time)} à ${hourFormat.format(time).replace(":", " h ")}`;
export const at = (time: number) => `le ${moment(time)}`;

function describe(change: Change): string {
  if (change.kind === "bulletin") {
    if (change.fields && change.publishedAt !== null) return t.bulletinFields(change.source, at(change.publishedAt), change.fields.map((field) => t.fields[field]).join(", "));
    return change.publishedAt === null ? t.bulletinNoDate(change.source) : t.bulletin(change.source, at(change.publishedAt));
  }
  if (change.kind === "level") return t.level(change.source, dayLabel.format(new Date(`${change.day}T12:00:00`)), change.before, change.after, change.after > change.before ? t.rose : t.fell, change.publishedAt === null ? t.publishedUnknown : at(change.publishedAt));
  const value = (n: number) => `${figure.format(n).replace("-", "−")} ${t.units[change.metric]}`;
  return t.forecast(dayLabel.format(new Date(`${change.day}T12:00:00`)), t.metrics[change.metric], value(change.before), value(change.after), at(change.askedAt));
}

/** Ce qui a changé pour une sortie suivie, à côté de la sortie : source, date et heure de la demande dans chaque ligne. */
export function AlertDetail({ entry, onOpen, onDismiss, onStop }: { entry: FollowEntry; onOpen: () => void; onDismiss: () => void; onStop: () => void }) {
  const alert = entry.alert;
  if (!alert) return null;
  return (
    <section aria-label={t.detailLabel(entry.title)} className="follow-alerts notice notice-warn stack" data-testid="follow-alert">
      <p>{t.changedSince}</p>
      <ul>{alert.changes.map((change, index) => <li key={index}>{describe(change)}</li>)}</ul>
      <div className="row">
        <button type="button" className="button" onClick={onOpen}>{t.openOuting}</button>
        <button type="button" className="button button-quiet" data-tone="valide" onClick={onDismiss}>{t.dismiss}</button>
        <button type="button" className="button button-quiet" data-tone="danger" onClick={onStop}>{t.stop}</button>
      </div>
    </section>
  );
}
