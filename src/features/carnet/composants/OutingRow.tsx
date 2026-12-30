"use client";

import Link from "next/link";
import dynamic from "next/dynamic";
import { useState } from "react";
import { countdown } from "@/features/carnet/logique/classement";
import { remainingLine } from "@/features/carnet/logique/reste";
import { momentText } from "@/features/preparation-sorties/logique/parcours/states";
import { prepHref } from "@/features/preparation-sorties/logique/parcours/prep";
import { modifiedAt } from "@/features/preparation-sorties/logique/sortie/record";
import type { SavedOuting } from "@/features/preparation-sorties/logique/sortie/saved";
import { frCarnet as t } from "@/shared/i18n/fr-carnet";
import { CarnetAlert } from "./CarnetAlert";
import { LazyCarnetFollow } from "./LazyCarnetFollow";
import { DoneNote } from "./DoneNote";
import { DoneReport } from "./DoneReport";
import { OutingActions } from "./OutingActions";
import { whenLine, whereLine } from "./outing-text";
import type { CarnetActions } from "./useCarnet";

/** Chargé à l'ouverture : les lecteurs de bulletins et de prévisions ne pèsent pas sur la liste. */
const ToSeeList = dynamic(() => import("./ToSeeList").catch(() => ({ default: () => null })), { loading: () => null });
const LINKS = ["meteo", "conditions", "relire"] as const;

/** Ce qu'il reste à voir de la prochaine sortie, replié sous sa ligne. */
function NextDetails({ outing }: { outing: SavedOuting }) {
  const [open, setOpen] = useState(false);
  return (
    <details className="carnet-next" onToggle={(event) => setOpen(event.currentTarget.open)}>
      <summary>{t.toSee}</summary>
      {open && <ToSeeList outing={outing} />}
      <p className="carnet-actions">
        {LINKS.map((step) => <Link key={step} className="button button-quiet button-petit" href={prepHref(step, outing.id)} prefetch={false}>{t.links[step]}</Link>)}
      </p>
    </details>
  );
}

type Props = { outing: SavedOuting; today: string; actions: CarnetActions; past?: boolean; upcoming?: boolean; next?: boolean };

/** Une préparation : son nom et « Rouvrir » mènent à la dernière étape ouverte, ou à la relecture une fois faite. */
export function OutingRow({ outing, today, actions, past, upcoming, next }: Props) {
  const done = outing.status === "faite";
  const state = done ? "faite" : outing.status === "annulee" ? "annulee" : outing.recordedAt ? "enregistree" : "brouillon";
  const href = prepHref(done ? "relire" : (outing.prep?.step ?? "lieu"), outing.id);
  const facts = [whereLine(outing), whenLine(outing)].filter(Boolean).join(" · ");
  const left = next ? countdown(outing, today) : null;
  // « Suivre » arrive après la liste : sa place est tenue, sinon les lignes descendent sous le doigt.
  const followable = !past && !done && outing.status !== "annulee" && !!(outing.main || outing.prep?.place);
  const toSee = upcoming ? remainingLine(outing) : "";
  return (
    <li id={`sortie-${outing.id}`} className="carnet-row">
      <h2 className="carnet-title"><Link className="carnet-name" href={href} prefetch={false}>{outing.title}</Link></h2>
      <p className="carnet-meta"><strong className="carnet-state">{t.states[state]}</strong>{facts && ` · ${facts}`}</p>
      <p className="carnet-meta">{t.modified(momentText(Date.parse(modifiedAt(outing))))}</p>
      {next && <p className="carnet-soon">{t.next}{left && ` · ${left.kind === "dans" ? t.countdown.dans(left.days) : t.countdown[left.kind]}`}</p>}
      {past && <p className="carnet-soon">{t.past}</p>}
      {toSee && <p className="carnet-meta">{toSee}</p>}
      <CarnetAlert outing={outing} />
      <OutingActions outing={outing} today={today} actions={actions} past={past}>
        <Link className="button button-primary button-petit" data-tone="valide" href={href} prefetch={false} aria-label={t.answer(t.reopen, outing.title)}>{t.reopen}</Link>
      </OutingActions>
      {next && <NextDetails outing={outing} />}
      <div className="carnet-follow-slot" data-expected={followable || undefined}><LazyCarnetFollow outing={outing} past={past} /></div>
      {done && <DoneNote title={outing.title} note={outing.done?.note ?? ""} save={(note) => actions.note(outing.id, note)} />}
      {done && <DoneReport outing={outing} save={(patch) => actions.report(outing.id, patch)} />}
    </li>
  );
}
