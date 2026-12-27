"use client";

import { useRef, useState, type ChangeEvent } from "react";
import { flushSync } from "react-dom";
import { COPY_MAX_BYTES, readCopy, writeCopy } from "@/features/carnet/logique/copie";
import { replaceOuting, restoreOutings, type Conflict } from "@/features/preparation-sorties/donnees/outing-store";
import type { SavedOuting } from "@/features/preparation-sorties/logique/sortie/saved";
import { frCarnet } from "@/shared/i18n/fr-carnet";
import { downloadFile } from "@/shared/stockage/files";

const t = frCarnet.copy;

type Said = { text: string; failed: boolean };

const moment = new Intl.DateTimeFormat("fr-FR", { dateStyle: "short", timeStyle: "short" });
const momentOf = (savedAt: string) => (Number.isNaN(Date.parse(savedAt)) ? t.unknownDate : moment.format(new Date(savedAt)));

/** Le fichier est lu et écrit sur l'appareil. Une version différente d'une sortie gardée attend une réponse. */
export function CopySection({ outings }: { outings: SavedOuting[] }) {
  const [said, setSaid] = useState<Said | null>(null);
  const [conflicts, setConflicts] = useState<Conflict[]>([]);
  const heading = useRef<HTMLHeadingElement>(null);
  const list = useRef<HTMLUListElement>(null);
  const refuse = (text: string) => setSaid({ text, failed: true });

  const download = () => {
    const { name, text, tooBig } = writeCopy(outings, new Date());
    downloadFile(new File([text], name, { type: "application/json" }));
    setSaid(tooBig ? { text: t.tooBig, failed: true } : null);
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

  /** La ligne traitée disparaît : le clavier va au conflit suivant, sinon au titre. */
  const settle = (outing: SavedOuting) => {
    const next = conflicts[conflicts.findIndex(({ file }) => file.id === outing.id) + 1]?.file.id;
    flushSync(() => setConflicts((all) => all.filter(({ file }) => file.id !== outing.id)));
    (next ? list.current?.querySelector<HTMLElement>(`[data-conflict="${CSS.escape(next)}"] button`) : heading.current)?.focus();
  };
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
      <h2 ref={heading} id="carnet-copy-title" tabIndex={-1} className="carnet-kicker">{t.title}</h2>
      <p className="carnet-meta">{t.where}{outings.length > 0 && ` ${t.holds}`}</p>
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
          <ul ref={list}>
            {conflicts.map(({ file, kept }) => (
              <li key={file.id} data-conflict={file.id}>
                <strong>{file.title}</strong>
                <p className="carnet-meta">
                  {t.inFile(momentOf(file.savedAt))} {kept ? t.here(momentOf(kept.savedAt), kept.title === file.title ? "" : kept.title) : t.hereUnreadable}
                </p>
                <button type="button" className="button" onClick={() => void take(file)} aria-label={t.takeFor(file.title)}>{t.take}</button>
                <button type="button" className="button button-quiet" onClick={() => settle(file)} aria-label={t.leaveFor(file.title)}>{t.leave}</button>
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}
