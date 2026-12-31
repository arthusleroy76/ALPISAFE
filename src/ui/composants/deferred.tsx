"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";

/**
 * Code chargé seulement quand on le demande. `use(wanted)` rend le module dès qu'il est là, et `status`, à poser
 * juste avant le bloc : l'attente, l'échec avec « Réessayer » (sans recharger la page, la trace reste), puis,
 * après un nouvel essai réussi, le repère qui place le clavier sur le bloc arrivé.
 * `next/dynamic` ne convient pas ici : il garde l'échec, et le morceau ne se redemande plus.
 * Une fois chargé, le module est rendu tout de suite à chaque nouvel affichage.
 */
export function deferred<M>(load: () => Promise<M>, reloadNote: string | null = "Recharger ferme la trace ouverte : il faudra la réimporter.") {
  let loaded: M | null = null;
  let pending: Promise<M> | null = null;
  const fetchModule = () => (pending ??= load().then(
    (module) => (loaded = module),
    (error: unknown) => {
      pending = null;
      throw error;
    },
  ));
  return {
    preload: () => {
      fetchModule().catch((error: unknown) => console.warn("Bloc non chargé d’avance", error));
    },
    use(wanted: boolean): { module: M | null; status: ReactNode; failed: boolean } {
      const [, setArrived] = useState(false);
      const [failed, setFailed] = useState(false);
      const [failures, setFailures] = useState(0);
      /** Vrai entre « Réessayer » et le moment où le clavier a retrouvé une place. */
      const wantsFocus = useRef(false);
      useEffect(() => {
        if (!wanted || failed || loaded) return;
        let live = true;
        fetchModule().then(
          () => live && setArrived(true),
          (error: unknown) => {
            console.warn("Bloc non chargé", error);
            if (!live) return;
            setFailed(true);
            setFailures((count) => count + 1);
          },
        );
        return () => {
          live = false;
        };
      }, [wanted, failed]);

      const retry = () => {
        wantsFocus.current = true;
        setFailed(false);
      };
      const focusRetry = (button: HTMLButtonElement | null) => {
        if (!button || !wantsFocus.current) return;
        wantsFocus.current = false;
        button.focus();
      };
      const focusBlock = (mark: HTMLSpanElement | null) => {
        const block = mark?.nextElementSibling;
        if (!(block instanceof HTMLElement) || !wantsFocus.current) return;
        wantsFocus.current = false;
        block.tabIndex = -1;
        block.focus();
      };

      let status: ReactNode = <p role="status" className="hint">Chargement…</p>;
      if (loaded) status = failures > 0 ? <span hidden ref={focusBlock} /> : null;
      else if (failed) {
        status = (
          <div role="alert" className="notice">
            <p>{failures > 1 ? "Ce bloc n’a toujours pas pu se charger." : "Ce bloc n’a pas pu se charger."}</p>
            <button type="button" className="button" data-tone="moyen" ref={focusRetry} onClick={retry}>Réessayer</button>
            {failures > 1 && (
              <>
                <button type="button" className="button" data-tone="moyen" onClick={() => location.reload()}>Recharger la page</button>
                {reloadNote && <p>{reloadNote}</p>}
              </>
            )}
          </div>
        );
      }
      return { module: wanted ? loaded : null, status, failed: failed && !loaded };
    },
  };
}
