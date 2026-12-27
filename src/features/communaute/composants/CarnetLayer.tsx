"use client";

/** Repères du carnet sur la carte : un par observation avec un « oui », sans couleur de danger. Chargé quand la couche est allumée. */
import { useEffect, type RefObject } from "react";
import { useObservations } from "./useObservations";
import type { MapApi } from "@/features/carte/composants/MapCanvas";
import { isOld, sightings } from "@/features/communaute/logique/fraicheur";
import { findingLines, whenText } from "@/features/communaute/logique/resume";
import { observationTexts } from "@/shared/i18n/fr-observations";
import "@/features/communaute/communaute.css";

export default function CarnetLayer({ api }: { api: RefObject<MapApi | null> }) {
  const { list } = useObservations();
  useEffect(() => {
    const now = Date.now();
    const removers = list.flatMap((observation) => {
      const kinds = sightings(observation);
      if (!kinds.length) return [];
      const old = isOld(observation, now, kinds);
      const pin = document.createElement("a");
      pin.href = "/fr/observation";
      pin.className = "obs-pin";
      if (old) pin.dataset.old = "";
      const what = findingLines(observation, now, kinds).map((line) => line.text).join(" ; ");
      pin.setAttribute("aria-label", observationTexts.layer.marker(whenText(observation.observedAt, now), what, old));
      pin.title = pin.getAttribute("aria-label")!;
      return api.current?.pin([observation.point.lng, observation.point.lat], pin) ?? [];
    });
    return () => removers.forEach((remove) => remove());
  }, [list, api]);
  return null;
}
