"use client";

import { useState, type ChangeEvent } from "react";
import { COPY_MAX_BYTES, readCopy, writeCopy } from "@/features/carnet/logique/copie";
import { replaceOuting, restoreOutings } from "@/features/preparation-sorties/donnees/outing-store";
import type { SavedOuting } from "@/features/preparation-sorties/logique/sortie/saved";
import { frCarnet } from "@/shared/i18n/fr-carnet";
import { downloadFile } from "@/shared/stockage/files";

const t = frCarnet.copy;

type Said = { text: string; failed: boolean };

/** Le fichier est lu et écrit sur l'appareil. Une version différente d'une sortie gardée attend une réponse. */
export function CopySection({ outings }: { outings: SavedOuting[] }) {
  const [said, setSaid] = useState<Said | null>(null);
  const [conflicts, setConflicts] = useState<SavedOuting[]>([]);
  const refuse = (text: string) => setSaid({ text, failed: true });

  const download = () => {
    const { name, text } = writeCopy(outings, new Date());
    downloadFile(new File([text], name, { type: "application/json" }));
  };

  const restore = async (event: ChangeEvent<HTMLInputElement>) => {
    const input = event.target;
    const file = input.files?.[0];
    if (!file) return;
    setSaid(null);
    setConflicts([]);
    try {
      // Un fichier trop gros n'est pas même lu.
      const read = file.size > COPY_MAX_BYTES ? ({ status: "trop-gros" } as const) : readCopy(await file.text(), file.size);
      if (read.status !== "ok") return refuse(t.refused[read.status]);
      const { added, same, conflicts } = await restoreOutings(read.outings);
      setConflicts(conflicts);
      setSaid({ text: t.result(added, same, read.unreadable), failed: false });
    } catch (error) {
      console.warn("Copie non reprise", error);
      refuse(t.failed);
    } finally {
      // Le même fichier peut être choisi de nouveau.
      input.value = "";
    }
  };

  const settle = (outing: SavedOuting) => setConflicts((list) => list.filter((other) => other.id !== outing.id));
  const take = async (outing: SavedOuting) => {
    try {
      await replaceOuting(outing);
      settle(outing);
      setSaid({ text: t.taken(outing.title), failed: false });
    } catch (error) {
      console.warn("Version du fichier non reprise", error);
      refuse(t.failed);
    }
  };

  return (
    <section className="carnet-group carnet-copy" aria-labelledby="carnet-copy-title">
      <h2 id="carnet-copy-title" className="carnet-kicker">{t.title}</h2>
      <p className="carnet-meta">{t.where} {t.holds}</p>
      <div className="carnet-actions">
        {outings.length > 0 && <button type="button" className="button" onClick={download}>{t.download}</button>}
        <label className="button button-quiet">
          {t.restore}
          <input type="file" accept="application/json,.json" className="sr-only" onChange={(event) => void restore(event)} />
        </label>
      </div>
      <p role="status" className={said && !said.failed ? "carnet-meta" : "sr-only"}>{said && !said.failed ? said.text : ""}</p>
      {said?.failed && <p role="alert" className="notice notice-warn">{said.text}</p>}
      {conflicts.length > 0 && (
        <div className="carnet-conflicts">
          <p>{t.conflicts}</p>
          <ul>
            {conflicts.map((outing) => (
              <li key={outing.id}>
                <strong>{outing.title}</strong>
                <button type="button" className="button" onClick={() => void take(outing)} aria-label={t.takeFor(outing.title)}>{t.take}</button>
                <button type="button" className="button button-quiet" onClick={() => settle(outing)} aria-label={t.leaveFor(outing.title)}>{t.leave}</button>
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}
