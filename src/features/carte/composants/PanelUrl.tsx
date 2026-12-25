"use client";

import { useSearchParams } from "next/navigation";
import { useEffect, useEffectEvent } from "react";
import { PANEL_PARAM, PANEL_SECTION_PARAM, parsePanelSection, parsePanelTab, type PanelTab } from "@/features/carte/logique/panel-tab";
import { providers } from "@/shared/providers";

/**
 * Signale l'onglet demandé par l'adresse : à l'arrivée, puis à chaque navigation (onglets du haut, retour).
 * À part, sous `Suspense` : la lecture de l'adresse ne doit pas empêcher le panneau d'être dans la page servie.
 */
export function PanelUrl({ onAsk }: { onAsk: (tab: PanelTab, explore: ReturnType<typeof parsePanelSection>) => void }) {
  const params = useSearchParams();
  const ask = useEffectEvent(onAsk);
  useEffect(
    () => ask(parsePanelTab(params.get(PANEL_PARAM), providers.weather.enabled), parsePanelSection(params.get(PANEL_PARAM), params.get(PANEL_SECTION_PARAM))),
    [params],
  );
  return null;
}
