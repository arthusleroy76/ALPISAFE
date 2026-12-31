"use client";

import { useSearchParams } from "next/navigation";
import { createContext, Suspense, useContext, useEffect, useRef, useState, type Dispatch, type ReactNode, type RefObject, type SetStateAction } from "react";
import { useNow } from "@/shared/hooks/useNow";
import { useWeather, type Weather } from "@/features/meteo-avalanches/meteo/composants/useWeather";
import { visit } from "@/features/preparation-sorties/logique/parcours/draft";
import type { DraftPoint } from "@/features/preparation-sorties/logique/sortie/draw";
import { prepHref, type PrepPlace, type PrepStepId } from "@/features/preparation-sorties/logique/parcours/prep";
import type { Camera } from "./usePrepMap";
import { usePreparation, type Preparation } from "./usePreparation";

/** Un tracé à la main en cours. `from` : empreinte de la trace reprise, sinon `null`. */
export type Drawing = { points: DraftPoint[]; from: string | null };

type Parcours = Preparation & {
  /** Dessins en cours, par sortie (« » tant qu'aucune n'existe) : gardés d'une étape à l'autre, perdus au rechargement. */
  drawings: Record<string, Drawing>;
  setDrawings: Dispatch<SetStateAction<Record<string, Drawing>>>;
  /** L'identifiant de l'adresse, ou de la sortie à l'écran. */
  id: string | null;
  weather: Weather;
  now: number;
  cameraRef: RefObject<Camera | null>;
};

const Context = createContext<Parcours | null>(null);

export function useParcours() {
  const value = useContext(Context);
  if (!value) throw new Error("useParcours hors du parcours");
  return value;
}

/** Seul endroit qui lit `?sortie=` : isolé sous `Suspense`, il ne retire rien du rendu du serveur. */
function ReadUrl({ onId }: { onId: (id: string | null) => void }) {
  const params = useSearchParams();
  const id = params.get("sortie");
  useEffect(() => onId(id), [id, onId]);
  return null;
}

/** La préparation ouverte et la prévision demandée, tenues pour toutes les pages du parcours. */
export function PrepProvider({ children }: { children: ReactNode }) {
  // `undefined` : l'adresse n'est pas encore lue. Rien ne doit alors ressembler à une préparation neuve.
  const [asked, setAsked] = useState<string | null | undefined>(undefined);
  const preparation = usePreparation(asked ?? null);
  const weather = useWeather();
  const now = useNow();
  const cameraRef = useRef<Camera | null>(null);
  const [drawings, setDrawings] = useState<Record<string, Drawing>>({});
  const status = asked === undefined ? "loading" : preparation.status;
  const id = preparation.outing?.id ?? asked ?? null;

  return (
    <Context.Provider value={{ ...preparation, status, id, weather, now, cameraRef, drawings, setDrawings }}>
      <Suspense fallback={null}><ReadUrl onId={setAsked} /></Suspense>
      {children}
    </Context.Provider>
  );
}

/** Note la page ouverte, et enregistre en la quittant. */
export function useStepVisit(step: PrepStepId) {
  const { outing, update, flush } = useParcours();
  const id = outing?.id;
  useEffect(() => {
    if (!id) return;
    update((now) => visit(now, step));
    return () => void flush();
  }, [id, step, update, flush]);
}

/** Choisit le lieu et, au premier choix, donne son identifiant à l'adresse sans recharger la page. */
export function useChoosePlace() {
  const { choose, outing } = useParcours();
  return (place: PrepPlace) => {
    const id = choose(place);
    if (id && id !== outing?.id) window.history.replaceState(null, "", prepHref("lieu", id));
    return id;
  };
}
