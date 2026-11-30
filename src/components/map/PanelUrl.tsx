"use client";

import { useSearchParams } from "next/navigation";
import { useEffect, useEffectEvent } from "react";
import { PANEL_PARAM, parsePanelTab, type PanelTab } from "@/domain/map/panel-tab";
import { providers } from "@/providers";

/**
 * Signale l'onglet demandé par l'adresse : à l'arrivée, puis à chaque navigation (onglets du haut, retour).
 * À part, sous `Suspense` : la lecture de l'adresse ne doit pas empêcher le panneau d'être dans la page servie.
 */
export function PanelUrl({ onAsk }: { onAsk: (tab: PanelTab) => void }) {
  const params = useSearchParams();
  const ask = useEffectEvent(onAsk);
  useEffect(() => ask(parsePanelTab(params.get(PANEL_PARAM), providers.weather.enabled)), [params]);
  return null;
}
