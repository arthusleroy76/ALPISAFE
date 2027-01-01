"use client";

import type { MouseEvent } from "react";
import { flushSync } from "react-dom";
import { HUTS_MAX, isKept, keepHut, type NewHut } from "@/features/preparation-sorties/logique/sortie/huts";
import { localDay } from "@/features/preparation-sorties/logique/parcours/weather-slots";
import { fr } from "@/shared/i18n/fr";
import { useParcours } from "./PrepContext";
import "./huts.css";

/** « Noter dans ma sortie » sous un lieu d’une liste (`li`), ou la mention qu’il l’est déjà. Rien quand la liste est pleine. */
export function KeepHut({ hut, label = hut.name }: { hut: NewHut; /** Ce qui nomme le lieu à la voix, quand son nom ne suffit pas. */ label?: string }) {
  const { outing, update } = useParcours();
  if (!outing) return null;
  if (isKept(outing.huts, hut)) return <p className="hint prep-noted" tabIndex={-1}>{fr.refuges.kept}<span className="sr-only"> : {hut.name}</span></p>;
  if (outing.huts.length >= HUTS_MAX) return null;
  const note = (event: MouseEvent<HTMLButtonElement>) => {
    const row = event.currentTarget.closest("li");
    flushSync(() => update((now) => ({ ...now, huts: keepHut(now.huts, hut, localDay(new Date())) })));
    // Le bouton actionné vient de disparaître : la mention qui le remplace est lue avec le nom.
    row?.querySelector<HTMLElement>(".prep-noted")?.focus();
  };
  return (
    // Le nom passe par `aria-label` : répété dans la page, il doublerait celui de la ligne.
    <button type="button" className="button button-quiet button-petit" data-tone="valide" aria-label={`${fr.refuges.keep} : ${label}`} onClick={note}>
      {fr.refuges.keep}
    </button>
  );
}
