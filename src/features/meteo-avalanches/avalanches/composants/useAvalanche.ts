import { useCallback, useMemo, useState } from "react";
import type { AinevaRegion } from "@/features/meteo-avalanches/avalanches/logique/aineva";
import { fetchAinevaBulletin, fetchAranBulletin, fetchBulletin } from "@/features/meteo-avalanches/avalanches/donnees/avalanche";
import type { BulletinAnswer } from "@/features/meteo-avalanches/avalanches/donnees/avalanche-server";

export type ShownBulletins = Extract<BulletinAnswer, { status: "ok" }>;

/** Rien n'est demandé sans un geste. La réponse couvre toute la zone de la source : changer de point ne redemande rien. */
export function useAvalanche(fetchFromRelay: () => Promise<BulletinAnswer> = fetchBulletin) {
  const [step, setStep] = useState<"idle" | "asking" | "failed">("idle");
  const [shown, setShown] = useState<ShownBulletins | null>(null);

  const ask = async () => {
    setStep("asking");
    const answer = await fetchFromRelay();
    setShown(answer.status === "ok" ? answer : null);
    setStep(answer.status === "ok" ? "idle" : "failed");
    return answer.status === "ok" ? answer : null;
  };

  return { step, shown, ask };
}

export type Avalanche = ReturnType<typeof useAvalanche>;

type RelayedState = Pick<Avalanche, "step" | "shown">;
const NOT_ASKED: RelayedState = { step: "idle", shown: null };

/**
 * AINEVA (une réponse par région) et Val d'Aran (`region` `null`) : gardés au-dessus de leur section, pour qu'un
 * bulletin lu reste quand le point change sans changer de source.
 */
export function useItalyAranBulletins(onRead?: (region: AinevaRegion | null, answer: ShownBulletins) => void): ItalyAran {
  const [states, setStates] = useState<Partial<Record<AinevaRegion | "aran", RelayedState>>>({});
  /** La région du départ de la trace, telle que la synthèse l'a cherchée ; `contours` : la recherche a échoué. */
  const [start, setStart] = useState<ItalyAran["start"]>(null);
  const get = useCallback((region: AinevaRegion | null): Avalanche => {
    const key = region ?? "aran";
    const keep = (state: RelayedState) => setStates((all) => ({ ...all, [key]: state }));
    const { step, shown } = states[key] ?? NOT_ASKED;
    const ask = async () => {
      keep({ step: "asking", shown });
      const answer = await (region ? fetchAinevaBulletin(region) : fetchAranBulletin());
      keep({ step: answer.status === "ok" ? "idle" : "failed", shown: answer.status === "ok" ? answer : null });
      if (answer.status === "ok") onRead?.(region, answer);
      return answer.status === "ok" ? answer : null;
    };
    return { step, shown, ask };
  }, [states, onRead]);
  // Même objet tant que rien ne change : la synthèse de la sortie le suit.
  return useMemo(() => Object.assign((region: AinevaRegion | null) => get(region), { start, setStart }), [get, start]);
}

export type ItalyAran = ((region: AinevaRegion | null) => Avalanche) & {
  start: AinevaRegion | "aran" | "contours" | null;
  setStart: (start: AinevaRegion | "aran" | "contours" | null) => void;
};
