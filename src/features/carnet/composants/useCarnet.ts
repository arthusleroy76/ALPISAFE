"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { stopFollow } from "@/features/alertes/donnees/follow-store";
import { cancel, markDone, postpone, resume, withDoneNote, withReport } from "@/features/carnet/logique/gestes";
import { startAgain } from "@/features/carnet/logique/repartir";
import { deleteOuting, getOuting, newOutingId, reloadOutings, writeOuting } from "@/features/preparation-sorties/donnees/outing-store";
import type { Report } from "@/features/preparation-sorties/logique/sortie/report";
import type { SavedOuting } from "@/features/preparation-sorties/logique/sortie/saved";
import { frCarnet } from "@/shared/i18n/fr-carnet";

const t = frCarnet.said;

/** Ce qui vient d'être fait, et la sortie où poser le clavier (`null` : sur le message). */
type Said = { text: string; failed: boolean; focus: string | null };

/**
 * Les gestes du carnet. Chaque écriture repart de la version relue sur l'appareil, pour ne pas écraser ce qu'un
 * autre onglet a noté.
 */
export function useCarnet() {
  const [said, setSaid] = useState<Said | null>(null);
  const message = useRef<HTMLParagraphElement>(null);
  const busy = useRef(false);

  // Le bouton utilisé a disparu avec sa ligne : le clavier la suit là où elle est rangée.
  useEffect(() => {
    // Après un échec, le bouton est toujours là : le clavier y reste.
    if (!said || said.failed) return;
    const row = said.focus ? document.querySelector<HTMLElement>(`#${CSS.escape(`sortie-${said.focus}`)} a`) : null;
    row?.focus();
    if (!row || document.activeElement !== row) message.current?.focus();
  }, [said]);

  // Next garde la page quittée et relance ses effets au retour : le dernier geste ne doit pas reprendre le clavier.
  useLayoutEffect(() => () => setSaid(null), []);

  const run = async (work: () => Promise<Omit<Said, "failed">>) => {
    if (busy.current) return;
    busy.current = true;
    try {
      setSaid({ ...(await work()), failed: false });
    } catch (error) {
      console.warn("Carnet non enregistré", error);
      setSaid({ text: t.failed, failed: true, focus: null });
    } finally {
      busy.current = false;
    }
  };

  const gone = async () => {
    await reloadOutings();
    return { text: t.gone, focus: null };
  };

  const change = (outing: SavedOuting, next: (kept: SavedOuting) => SavedOuting, text: string) =>
    run(async () => {
      const kept = await getOuting(outing.id);
      const written = kept && (await writeOuting(next(kept), kept));
      if (!written) return gone();
      if (written.status === "faite" || written.status === "annulee") stopFollow(written.id);
      return { text, focus: written.id };
    });

  /** Ce qui s'écrit pendant la frappe : sans message ni déplacement du clavier. */
  const keep = async (id: string, next: (kept: SavedOuting) => SavedOuting): Promise<boolean> => {
    try {
      const kept = await getOuting(id);
      const written = kept && (await writeOuting(next(kept), kept));
      if (!written) setSaid({ ...(await gone()), failed: false });
      return !!written;
    } catch (error) {
      console.warn("Saisie non enregistrée", error);
      return false;
    }
  };

  return {
    said,
    message,
    done: (outing: SavedOuting, on: string) => change(outing, (kept) => markDone(kept, on), t.done(outing.title)),
    notDone: (outing: SavedOuting) => change(outing, resume, t.notDone(outing.title)),
    postpone: (outing: SavedOuting) => change(outing, postpone, t.postponed(outing.title)),
    cancel: (outing: SavedOuting) => change(outing, cancel, t.cancelled(outing.title)),
    again: (outing: SavedOuting) =>
      run(async () => {
        const kept = await getOuting(outing.id);
        const written = kept && (await writeOuting(startAgain(kept, newOutingId(), new Date()), null));
        return written ? { text: t.again(written.title), focus: written.id } : gone();
      }),
    remove: (outing: SavedOuting) =>
      run(async () => {
        await deleteOuting(outing.id);
        stopFollow(outing.id);
        return { text: t.removed(outing.title), focus: null };
      }),
    note: (id: string, note: string) => keep(id, (kept) => withDoneNote(kept, note)),
    report: (id: string, patch: Report) => keep(id, (kept) => withReport(kept, patch)),
  };
}

export type CarnetActions = ReturnType<typeof useCarnet>;
