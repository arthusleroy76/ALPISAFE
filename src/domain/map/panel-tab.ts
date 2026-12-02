/** Onglet ouvert dans le panneau de la carte. Il s'écrit dans l'adresse : `/fr/carte?onglet=meteo`. */
export const PANEL_TABS = ["trace", "sortie", "explorer", "meteo"] as const;
export type PanelTab = (typeof PANEL_TABS)[number];

export const PANEL_PARAM = "onglet";

/** Adresse d'un onglet ; « Trace », l'onglet par défaut, garde l'adresse nue de la carte. */
export const panelHref = (tab: PanelTab) => (tab === "trace" ? "/fr/carte" : `/fr/carte?${PANEL_PARAM}=${tab}`);

/** Les anciens onglets « Couches » et « Lieux » sont réunis dans « Explorer » : leurs adresses y mènent encore. */
const OLD_ADDRESSES: Record<string, PanelTab> = { couches: "explorer", lieux: "explorer" };

/** Une valeur inconnue, ou la météo quand elle n'est pas branchée, ouvre « Trace ». */
export function parsePanelTab(value: string | null, weatherEnabled: boolean): PanelTab {
  const tab = PANEL_TABS.find((known) => known === value) ?? (value ? OLD_ADDRESSES[value] : undefined) ?? "trace";
  return tab === "meteo" && !weatherEnabled ? "trace" : tab;
}

/** Un onglet du haut déjà courant ne change pas l'adresse : il demande alors au panneau de se montrer. */
export const PANEL_SHOW_EVENT = "alpisafe:panneau";
