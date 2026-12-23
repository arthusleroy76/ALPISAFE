"use client";

import { useState } from "react";
import { sheetFromSaved } from "@/domain/outing/sheet-from-saved";
import { fr } from "@/i18n/fr";
import { useSavedOutings } from "@/lib/outing-store";

const when = new Intl.DateTimeFormat("fr-FR", { dateStyle: "short", timeStyle: "short" });
const t = fr.offline;

/** Une date d'enregistrement illisible (stockage abîmé) dit « date inconnue » plutôt que de faire planter la page. */
export function formatSavedAt(savedAt: string, formatter: Intl.DateTimeFormat): string {
  const at = new Date(savedAt);
  return Number.isNaN(at.getTime()) ? t.dateUnknown : formatter.format(at);
}

/**
 * Liste les sorties déjà gardées sur cet appareil (IndexedDB, `outing-store.ts`) et rejoue leur fiche
 * (`sheet-from-saved.ts`) sans aucune requête réseau : c'est ce qui doit marcher en mode avion.
 */
export function OfflineOutings() {
  const { status, outings } = useSavedOutings();
  const [open, setOpen] = useState<string | null>(null);

  return (
    <section aria-labelledby="hors-ligne-liste">
      <h2 id="hors-ligne-liste">{t.listTitle}</h2>
      {status === "error" && <p className="notice notice-warn">{t.unreadable}</p>}
      {status === "ready" && outings.length === 0 && <p className="hint">{t.empty}</p>}
      {outings.length > 0 && <p className="notice notice-warn">{t.dataAge}</p>}
      {outings.length > 0 && (
        <ul className="saved" aria-label={t.listTitle}>
          {outings.map((outing) => {
            const isOpen = open === outing.id;
            const sheet = isOpen ? sheetFromSaved(outing, { includeNames: false }) : null;
            return (
              <li key={outing.id}>
                <p><strong>{outing.title}</strong></p>
                <p className="hint">{t.savedOn(formatSavedAt(outing.savedAt, when))}{outing.main?.demo ? " · trace fictive" : ""}</p>
                {outing.main ? (
                  <div className="row">
                    <button type="button" className="button" aria-expanded={isOpen} onClick={() => setOpen(isOpen ? null : outing.id)}>
                      {isOpen ? t.closeSheet : t.openSheet}
                    </button>
                  </div>
                ) : <p className="hint">{t.needsTrack}</p>}
                {sheet && sheet.status === "unreadable" && <p className="notice notice-warn">{t.sheetUnreadable}</p>}
                {sheet && sheet.status === "ok" && (
                  <iframe title={t.sheetTitle(outing.title)} srcDoc={sheet.html} sandbox="" className="offline-sheet" />
                )}
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
