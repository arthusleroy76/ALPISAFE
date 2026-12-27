"use client";

import { useMemo, useState, useSyncExternalStore, type ReactNode } from "react";
import { TextPage } from "@/ui/layout/TextPage";
import { askedPreparation } from "@/features/hors-ligne/logique/read-request";
import { sheetFromSaved } from "@/features/preparation-sorties/logique/sortie/sheet-from-saved";
import { fr } from "@/shared/i18n/fr";
import { useSavedOutings } from "@/features/preparation-sorties/donnees/outing-store";
import { OfflinePreparation } from "./OfflinePreparation";

const when = new Intl.DateTimeFormat("fr-FR", { dateStyle: "short", timeStyle: "short" });
const t = fr.offline;

/** Une date d'enregistrement illisible (stockage abîmé) dit « date inconnue » plutôt que de faire planter la page. */
export function formatSavedAt(savedAt: string, formatter: Intl.DateTimeFormat): string {
  const at = new Date(savedAt);
  return Number.isNaN(at.getTime()) ? t.dateUnknown : formatter.format(at);
}

const followNetwork = (listener: () => void) => {
  addEventListener("online", listener);
  addEventListener("offline", listener);
  return () => {
    removeEventListener("online", listener);
    removeEventListener("offline", listener);
  };
};
const never = () => () => {};

/**
 * La page de repli : la liste des sorties gardées sur cet appareil (IndexedDB, `outing-store.ts`), ou la préparation
 * demandée. Aucune requête réseau : c'est ce qui doit marcher en mode avion. `children` suit la liste.
 */
export function OfflineOutings({ children }: { children: ReactNode }) {
  const { status, outings } = useSavedOutings();
  const online = useSyncExternalStore(followNetwork, () => navigator.onLine, () => true);
  // Le service worker rend cette page à l'adresse demandée : c'est elle qui dit ce qu'il faut ouvrir.
  const address = useSyncExternalStore(never, () => location.pathname + location.search, () => "");
  const asked = useMemo(() => {
    const url = new URL(address, "http://adresse.invalid");
    return askedPreparation(url.pathname, url.search);
  }, [address]);
  /** `undefined` : on suit l'adresse ; `null` : la liste, choisie par la personne. */
  const [picked, setPicked] = useState<string | null | undefined>(undefined);
  const wanted = picked === undefined ? asked?.id : picked;
  const reading = outings.find((outing) => outing.id === wanted);
  const elsewhere = address !== "" && !address.startsWith("/fr/hors-ligne");
  // Une coupure constatée puis finie : la page ne dit plus « Pas de réseau ». Sans ce signal (réseau trop faible,
  // le navigateur se croit en ligne), une page rendue à une autre adresse continue de le dire.
  const [lost, setLost] = useState(false);
  if (!online && !lost) setLost(true);

  if (reading) {
    return (
      <OfflinePreparation outing={reading} step={reading.id === asked?.id ? asked.step : null} online={online} cut={!online || (elsewhere && !lost)} onBack={() => setPicked(null)} />
    );
  }

  return (
    <TextPage title={t.title} lede={t.lede} notice={picked === undefined && asked && status === "ready" && <p role="alert" className="notice notice-warn">{fr.prepare.missing}</p>}>
      <List status={status} outings={outings} onRead={setPicked} />
      {children}
    </TextPage>
  );
}

type ListProps = ReturnType<typeof useSavedOutings> & { onRead: (id: string) => void };

/** Rejoue la fiche des sorties tracées (`sheet-from-saved.ts`) et mène à la relecture des préparations. */
function List({ status, outings, onRead }: ListProps) {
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
                <p>
                  <strong>{outing.title}</strong>
                  {outing.status !== "preparation" && <> · <span className="pill">{fr.saved.status[outing.status]}</span></>}
                </p>
                <p className="hint">{t.savedOn(formatSavedAt(outing.savedAt, when))}{outing.main?.demo ? " · trace fictive" : ""}</p>
                {!outing.main && <p className="hint">{t.needsTrack}</p>}
                {(outing.prep || outing.main) && (
                  <div className="row">
                    {outing.prep && <button type="button" className="button" onClick={() => onRead(outing.id)}>{t.readPrep}</button>}
                    {outing.main && (
                      <button type="button" className="button" aria-expanded={isOpen} onClick={() => setOpen(isOpen ? null : outing.id)}>
                        {isOpen ? t.closeSheet : t.openSheet}
                      </button>
                    )}
                  </div>
                )}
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
