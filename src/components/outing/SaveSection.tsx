"use client";

import { useState } from "react";
import { TITLE_MAX, type SavedOuting } from "@/domain/outing/saved";
import { fr } from "@/i18n/fr";
import { putOuting } from "@/lib/outing-store";

export function SaveSection({ title, savedId, onTitle, build, onSaved }: {
  title: string;
  /** Identifiant de la sortie affichée quand elle est déjà enregistrée : on la met alors à jour. */
  savedId: string | null;
  onTitle: (title: string) => void;
  build: () => SavedOuting;
  onSaved: (id: string) => void;
}) {
  // Le message ne vaut que pour la sortie concernée : il s'efface quand une autre est à l'écran.
  const [result, setResult] = useState<{ ok: boolean; id: string | null } | null>(null);
  const [busy, setBusy] = useState(false);
  const save = async () => {
    setBusy(true);
    setResult(null);
    try {
      const outing = build();
      await putOuting(outing);
      onSaved(outing.id);
      setResult({ ok: true, id: outing.id });
    } catch (error) {
      console.warn("Enregistrement impossible", error);
      setResult({ ok: false, id: savedId });
    } finally {
      setBusy(false);
    }
  };
  return (
    <section aria-labelledby="save-title" className="stack">
      <h2 id="save-title">Garder la sortie</h2>
      <div className="field">
        <label>
          <span>Nom de la sortie</span>
          <input type="text" value={title} maxLength={TITLE_MAX} onChange={(event) => { onTitle(event.target.value); setResult(null); }} />
        </label>
      </div>
      <button type="button" className="button button-primary" disabled={busy} onClick={() => void save()}>
        {savedId ? "Enregistrer les changements" : "Enregistrer sur cet appareil"}
      </button>
      {result && result.id === savedId && (result.ok
        ? <p role="status" className="notice">{fr.saved.done}</p>
        : <p role="alert" className="notice notice-warn">{fr.saved.failed}</p>)}
      <p className="hint">{fr.saved.where}</p>
    </section>
  );
}
