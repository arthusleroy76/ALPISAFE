"use client";

import { useState } from "react";
import type { LoadedTrack } from "@/features/preparation-sorties/composants/trace/GpxPanel";
import { TITLE_MAX } from "@/features/preparation-sorties/logique/sortie/saved";
import { fr } from "@/shared/i18n/fr";
import type { Outing } from "./useOuting";
import { useSaveOuting } from "./useSaveOuting";

export function SaveSection({ track, outing }: { track: LoadedTrack; outing: Outing }) {
  const { save, saving } = useSaveOuting(track, outing);
  // Le message ne vaut que pour la sortie concernée : il s'efface quand une autre est à l'écran.
  const [result, setResult] = useState<{ ok: boolean; id: string | null } | null>(null);
  const { savedId } = outing;
  const run = async () => {
    setResult(null);
    const ok = await save();
    if (ok !== null) setResult({ ok, id: ok ? null : savedId });
  };
  // Après un succès, l'identifiant vient d'être donné : le message se lie à lui par `null`.
  const shown = result && (result.ok ? savedId !== null : result.id === savedId);
  return (
    <section aria-labelledby="save-title" className="stack">
      <h2 id="save-title">Garder la sortie</h2>
      <div className="field">
        <label>
          <span>Nom de la sortie</span>
          <input type="text" value={outing.title} maxLength={TITLE_MAX} onChange={(event) => { outing.update({ title: event.target.value }); setResult(null); }} />
        </label>
      </div>
      <button type="button" className="button" data-tone="valide" disabled={saving} onClick={() => void run()}>
        {savedId ? "Enregistrer les changements" : "Enregistrer sur cet appareil"}
      </button>
      {shown && (result.ok
        ? <p role="status" className="notice">{fr.saved.done}</p>
        : <p role="alert" className="notice notice-warn">{fr.saved.failed}</p>)}
      <p className="hint">{fr.saved.where}</p>
    </section>
  );
}
