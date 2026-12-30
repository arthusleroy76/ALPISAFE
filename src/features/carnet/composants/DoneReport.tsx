"use client";

import dynamic from "next/dynamic";
import { useRef, useState } from "react";
import { flushSync } from "react-dom";
import type { Report } from "@/features/preparation-sorties/logique/sortie/report";
import type { SavedOuting } from "@/features/preparation-sorties/logique/sortie/saved";
import { frCompteRendu as t } from "@/shared/i18n/fr-compte-rendu";

/** Chargé à l'ouverture : l'horaire et la lecture de la trace ne pèsent pas sur la liste. */
const ReportForm = dynamic(
  () => import("./ReportForm").catch(() => ({ default: () => <p className="hint">{t.missing}</p> })),
  { loading: () => null },
);

export function DoneReport({ outing, save }: { outing: SavedOuting; save: (patch: Report) => Promise<boolean> }) {
  const [open, setOpen] = useState(false);
  const toggle = useRef<HTMLButtonElement>(null);
  const label = outing.done?.report ? t.edit : t.open;
  const close = () => {
    flushSync(() => setOpen(false));
    toggle.current?.focus();
  };
  return (
    <div className="carnet-report">
      {open ? (
        <ReportForm outing={outing} save={save} onClose={close} />
      ) : (
        <button ref={toggle} type="button" className="button button-quiet" data-tone={outing.done?.report ? "moyen" : "valide"} aria-label={`${label} : ${outing.title}`} onClick={() => setOpen(true)}>{label}</button>
      )}
    </div>
  );
}
