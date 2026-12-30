"use client";

import Link from "next/link";
import type { SavedOuting } from "@/features/preparation-sorties/logique/sortie/saved";
import { prepHref } from "@/features/preparation-sorties/logique/parcours/prep";
import { remainingLine } from "@/features/carnet/logique/reste";
import { CarnetAlert } from "./CarnetAlert";
import { LazyCarnetFollow } from "./LazyCarnetFollow";
import { DoneNote } from "./DoneNote";
import { DoneReport } from "./DoneReport";
import { OutingActions } from "./OutingActions";
import { whenLine, whereLine } from "./outing-text";
import type { CarnetActions } from "./useCarnet";

/** Une sortie du carnet : son nom mène à la préparation, ou à la relecture une fois faite. */
export function OutingRow({ outing, today, actions, past, upcoming }: { outing: SavedOuting; today: string; actions: CarnetActions; past?: boolean; upcoming?: boolean }) {
  const done = outing.status === "faite";
  const when = whenLine(outing);
  const where = whereLine(outing);
  const left = upcoming ? remainingLine(outing) : "";
  return (
    <li id={`sortie-${outing.id}`} className="carnet-row">
      <Link className="carnet-name" href={prepHref(done ? "relire" : (outing.prep?.step ?? "lieu"), outing.id)} prefetch={false}>{outing.title}</Link>
      {when && <p className="carnet-meta">{when}</p>}
      {where && <p className="carnet-meta">{where}</p>}
      {left && <p className="carnet-meta">{left}</p>}
      <OutingActions outing={outing} today={today} actions={actions} past={past} />
      <CarnetAlert outing={outing} />
      <LazyCarnetFollow outing={outing} past={past} />
      {done && <DoneNote title={outing.title} note={outing.done?.note ?? ""} save={(note) => actions.note(outing.id, note)} />}
      {done && <DoneReport outing={outing} save={(patch) => actions.report(outing.id, patch)} />}
    </li>
  );
}
