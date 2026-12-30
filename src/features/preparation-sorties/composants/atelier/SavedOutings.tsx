"use client";

import Link from "next/link";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { describeDate } from "@/features/preparation-sorties/logique/sortie/details";
import { ACTIVITIES } from "@/features/preparation-sorties/logique/sortie/rating";
import type { SavedOuting } from "@/features/preparation-sorties/logique/sortie/saved";
import { prepHref } from "@/features/preparation-sorties/logique/parcours/prep";
import { fr } from "@/shared/i18n/fr";
import { frCompte } from "@/shared/i18n/fr-compte";
import { deleteOuting, useSavedOutings } from "@/features/preparation-sorties/donnees/outing-store";
import { AlertDetail } from "@/features/alertes/composants/AlertDetail";
import { SAVED_PARAM } from "@/features/carte/logique/panel-tab";
import { setFollow, stopFollow, useFollows } from "@/features/alertes/donnees/follow-store";
import { FollowButton } from "@/features/alertes/composants/FollowButton";
import { when } from "./when";

/** « samedi 6 juillet 2030 · Ski de randonnée » : seulement ce qui a été saisi. */
const planned = ({ details, rating }: SavedOuting) =>
  [describeDate(details.date, "")?.label, ACTIVITIES.find((a) => a.id === rating.activity)?.label].filter(Boolean).join(" · ");

export function SavedOutings({ onOpen, onDeleted, accountAction }: {
  onOpen: (outing: SavedOuting) => void;
  onDeleted: (id: string) => void;
  /** Bouton « Garder aussi dans mon compte », absent quand les comptes sont éteints ou qu'on n'est pas connecté. */
  accountAction?: (outing: SavedOuting) => ReactNode;
}) {
  const { status, outings } = useSavedOutings();
  const follows = useFollows();
  const asked = useRef<string | null>(null);
  // Arrivée par « Voir » du bandeau : le détail de la sortie concernée prend le focus.
  useEffect(() => {
    asked.current ??= new URLSearchParams(location.search).get(SAVED_PARAM);
    const target = asked.current && document.getElementById(`suivi-${asked.current}`);
    if (target) {
      target.focus();
      target.scrollIntoView({ block: "nearest" });
      asked.current = "";
    }
  }, [outings, follows]);
  // La suppression se confirme : il n'y a pas de retour en arrière.
  const [doomed, setDoomed] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);
  const remove = async (id: string) => {
    try {
      await deleteOuting(id);
      stopFollow(id);
      onDeleted(id);
      setDoomed(null);
      setFailed(false);
    } catch {
      setFailed(true);
    }
  };
  return (
    <section aria-labelledby="saved-title" className="stack">
      <h2 id="saved-title">Sorties enregistrées</h2>
      {status === "error" && <p className="notice notice-warn">{fr.saved.unreadable}</p>}
      {failed && <p role="alert" className="notice notice-warn">{fr.saved.notDeleted}</p>}
      {status === "ready" && outings.length === 0 && <p className="hint">Aucune sortie enregistrée sur cet appareil.</p>}
      {outings.length > 0 && (
        <ul className="saved" aria-label="Sorties enregistrées">
          {outings.map((outing) => (
            <li key={outing.id}>
              <p>
                <strong>{outing.title}</strong>
                {outing.status !== "preparation" && <> · <span className="pill">{fr.saved.status[outing.status]}</span></>}
              </p>
              {outing.details.area.trim() && <p className="hint">{outing.details.area.trim()}</p>}
              {planned(outing) && <p className="hint">{planned(outing)}</p>}
              <p className="hint">Enregistrée le {when.format(new Date(outing.savedAt))}{!outing.main ? ` · ${fr.saved.noTrack}` : outing.main.demo ? " · trace fictive" : ""}</p>
              {follows[outing.id]?.alert && (
                <div id={`suivi-${outing.id}`} tabIndex={-1}>
                  <AlertDetail
                    entry={follows[outing.id]} onOpen={() => onOpen(outing)}
                    onDismiss={() => setFollow(outing.id, { ...follows[outing.id], alert: null })} onStop={() => stopFollow(outing.id)}
                  />
                </div>
              )}
              <div className="row">
                {outing.main ? (
                  <button type="button" className="button" onClick={() => onOpen(outing)} aria-label={`Ouvrir ${outing.title}`}>Ouvrir</button>
                ) : (
                  <Link className="button" data-tone="valide" href={prepHref(outing.prep?.step ?? "lieu", outing.id)} aria-label={`${fr.saved.resumePrep} : ${outing.title}`}>{fr.saved.resumePrep}</Link>
                )}
                {doomed === outing.id ? (
                  <>
                    <button type="button" className="button button-primary" data-tone="danger" onClick={() => void remove(outing.id)}>Confirmer la suppression</button>
                    <button type="button" className="button button-quiet" data-tone="danger" onClick={() => setDoomed(null)}>Annuler</button>
                  </>
                ) : (
                  <button type="button" className="button button-quiet" data-tone="danger" onClick={() => setDoomed(outing.id)} aria-label={`Supprimer ${outing.title}`}>Supprimer</button>
                )}
                {outing.main && accountAction?.(outing)}
                {outing.main && outing.status !== "annulee" && outing.status !== "faite" && <FollowButton outing={outing} />}
                {!outing.main && follows[outing.id] && (
                  <>
                    <button type="button" className="button button-quiet" data-tone="danger" onClick={() => stopFollow(outing.id)} aria-label={`${frCompte.alerts.unfollow} : ${outing.title}`}>{frCompte.alerts.unfollow}</button>
                    <p className="hint">{frCompte.alerts.followedNoTrack}</p>
                  </>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
