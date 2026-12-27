"use client";

import Link from "next/link";
import type { SavedOuting } from "@/features/preparation-sorties/logique/sortie/saved";
import { prepHref } from "@/features/preparation-sorties/logique/parcours/prep";
import { DoneNote } from "./DoneNote";
import { OutingActions } from "./OutingActions";
import { whenLine, whereLine } from "./outing-text";
import type { CarnetActions } from "./useCarnet";

/** Une sortie du carnet : son nom mène à la préparation, ou à la relecture une fois faite. */
export function OutingRow({ outing, today, actions, past }: { outing: SavedOuting; today: string; actions: CarnetActions; past?: boolean }) {
  const done = outing.status === "faite";
  const when = whenLine(outing);
  const where = whereLine(outing);
  return (
    <li id={`sortie-${outing.id}`} className="carnet-row">
      <Link className="carnet-name" href={prepHref(done ? "relire" : (outing.prep?.step ?? "lieu"), outing.id)} prefetch={false}>{outing.title}</Link>
      {when && <p className="carnet-meta">{when}</p>}
      {where && <p className="carnet-meta">{where}</p>}
      <OutingActions outing={outing} today={today} actions={actions} past={past} />
      {done && <DoneNote title={outing.title} note={outing.done?.note ?? ""} save={(note) => actions.note(outing.id, note)} />}
    </li>
  );
}
