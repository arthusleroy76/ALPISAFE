import { useCallback, useRef, useState } from "react";
import { MASSIFS } from "@/features/meteo-avalanches/avalanches/logique/bra";
import type { Point } from "@/features/meteo-avalanches/meteo/logique/forecast";
import { fetchBra } from "@/features/meteo-avalanches/avalanches/donnees/bra";
import { findMassif } from "@/features/meteo-avalanches/avalanches/donnees/bra-massifs";
import type { BraAnswer } from "@/features/meteo-avalanches/avalanches/donnees/bra-server";

/** `kind` et `name` : un lieu « massif » n'est qu'un point de vue approximatif, seul son nom vaut. */
export type BulletinPlace = Point & { kind?: string; name?: string };

const keyOf = (point: Point | null) => (point ? `${point.lat},${point.lng}` : "");

/**
 * Le massif est proposé d'après le lieu, le bulletin n'est demandé que sur un geste. Proposition, choix et réponse
 * ne valent que pour le lieu où ils ont été faits.
 */
export function useFrenchAvalanche(place: BulletinPlace | null, fetchFromRelay: typeof fetchBra = fetchBra) {
  const key = keyOf(place);
  const lat = place?.lat;
  const lng = place?.lng;
  const byContour = !!place && place.kind !== "massif";
  const named = place?.kind === "massif" ? (MASSIFS.find((massif) => massif.name === place.name)?.id ?? null) : null;

  const [choice, setChoice] = useState<{ key: string; massif: number | null } | null>(null);
  const [found, setFound] = useState<{ key: string; massif: number | null } | null>(null);
  const [asking, setAsking] = useState<string | null>(null);
  const [shown, setShown] = useState<{ key: string; massif: number; answer: BraAnswer } | null>(null);
  /** Seule la dernière demande a le droit de s'afficher. */
  const latest = useRef(0);

  const chosen = choice?.key === key ? choice : null;
  const proposal = found?.key === key ? found : null;
  const massif = chosen ? chosen.massif : (named ?? proposal?.massif ?? null);

  const locate = useCallback(async () => {
    if (!byContour || lat === undefined || lng === undefined) return;
    const massif = await findMassif({ lat, lng });
    if (massif !== undefined) setFound({ key: keyOf({ lat, lng }), massif });
  }, [byContour, lat, lng]);

  /**
   * `at` : un point posé dans le même geste (l'état n'est pas encore à jour). Un massif choisi à la main y est emporté.
   * `wanted` : un massif choisi et demandé d'un seul geste.
   */
  const ask = async (at?: Point, wanted?: number) => {
    const target = at ? keyOf(at) : key;
    const request = (latest.current += 1);
    let id = wanted ?? massif;
    if (wanted !== undefined) setChoice({ key: target, massif: wanted });
    else if (at && target !== key) {
      if (chosen) setChoice({ key: target, massif: id });
      else {
        id = (await findMassif(at)) ?? null;
        if (request !== latest.current) return;
        setFound({ key: target, massif: id });
      }
    }
    setAsking(id === null ? null : target);
    if (id === null) return;
    const answer = await fetchFromRelay(id);
    if (request !== latest.current) return;
    setShown({ key: target, massif: id, answer });
    setAsking(null);
  };
  const choose = (next: number | null) => setChoice({ key, massif: next });
  const answer = shown && shown.key === key && shown.massif === massif ? shown.answer : null;
  const step: "idle" | "asking" = asking === key ? "asking" : "idle";
  const hint: "proposed" | "outside" | null = chosen || !proposal ? null : proposal.massif === null ? "outside" : "proposed";

  return { massif, choose, step, answer, ask, locate, hint };
}

export type FrenchAvalanche = ReturnType<typeof useFrenchAvalanche>;
