"use client";

import Link from "next/link";
import dynamic from "next/dynamic";
import { useRouter } from "next/navigation";
import { AlertDetail } from "@/features/alertes/composants/AlertDetail";
import { setFollow, stopFollow, useFollows } from "@/features/alertes/donnees/follow-store";
import { countdown } from "@/features/carnet/logique/classement";
import type { SavedOuting } from "@/features/preparation-sorties/logique/sortie/saved";
import { prepHref } from "@/features/preparation-sorties/logique/parcours/prep";
import { frCarnet as t } from "@/shared/i18n/fr-carnet";
import { OutingActions } from "./OutingActions";
import { whenLine, whereLine } from "./outing-text";
import type { CarnetActions } from "./useCarnet";

/** Chargé après la liste : les lecteurs de bulletins et de prévisions ne pèsent pas sur elle. */
const ToSeeList = dynamic(() => import("./ToSeeList").catch(() => ({ default: () => null })), { loading: () => null });
const LINKS = ["meteo", "conditions", "relire"] as const;

export function NextOuting({ outing, today, actions }: { outing: SavedOuting; today: string; actions: CarnetActions }) {
  const router = useRouter();
  const entry = useFollows()[outing.id];
  const left = countdown(outing, today);
  const where = whereLine(outing);
  const resume = prepHref(outing.prep?.step ?? "lieu", outing.id);
  return (
    <section id={`sortie-${outing.id}`} className="carnet-next" aria-labelledby="carnet-next-title">
      <h2 id="carnet-next-title" className="carnet-kicker">{t.groups.next}</h2>
      <h3><Link className="carnet-name" href={resume} prefetch={false}>{outing.title}</Link></h3>
      <p className="carnet-date">
        {left && <><strong>{left.kind === "dans" ? t.countdown.dans(left.days) : t.countdown[left.kind]}</strong> · </>}
        {whenLine(outing)}
      </p>
      {where && <p className="carnet-meta">{where}</p>}
      <ToSeeList outing={outing} />
      {entry?.alert && (
        <AlertDetail entry={entry} onOpen={() => router.push(resume)} onDismiss={() => setFollow(outing.id, { ...entry, alert: null })} onStop={() => stopFollow(outing.id)} />
      )}
      <OutingActions outing={outing} today={today} actions={actions}>
        <Link className="button button-primary" data-tone="normal" href={resume} prefetch={false}>{t.resume}</Link>
        {LINKS.map((step) => <Link key={step} className="button button-quiet" href={prepHref(step, outing.id)} prefetch={false}>{t.links[step]}</Link>)}
      </OutingActions>
    </section>
  );
}
