"use client";

import { useEffect, useState, type ReactNode } from "react";

/**
 * Code chargé seulement quand on le demande. `use(wanted)` rend le module dès qu'il est là, et sinon ce qu'il
 * faut montrer à sa place : l'attente, ou l'échec avec « Réessayer » (sans recharger la page, la trace reste).
 * `next/dynamic` ne convient pas ici : il garde l'échec, et le morceau ne se redemande plus.
 * Une fois chargé, le module est rendu tout de suite à chaque nouvel affichage.
 */
export function deferred<M>(load: () => Promise<M>) {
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
    use(wanted: boolean): { module: M | null; status: ReactNode } {
      const [, setArrived] = useState(false);
      const [failed, setFailed] = useState(false);
      useEffect(() => {
        if (!wanted || failed || loaded) return;
        let live = true;
        fetchModule().then(
          () => live && setArrived(true),
          (error: unknown) => {
            console.warn("Bloc non chargé", error);
            if (live) setFailed(true);
          },
        );
        return () => {
          live = false;
        };
      }, [wanted, failed]);
      const status = failed && !loaded
        ? <p role="alert" className="notice">Ce bloc n’a pas pu se charger. <button type="button" className="button" onClick={() => setFailed(false)}>Réessayer</button></p>
        : <p role="status" className="hint">Chargement…</p>;
      return { module: wanted ? loaded : null, status };
    },
  };
}
