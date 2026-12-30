/** Onglet ouvert dans le panneau de la carte. Il s'écrit dans l'adresse : `/fr/carte/outils?onglet=meteo`. */
export const PANEL_TABS = ["trace", "sortie", "explorer", "meteo"] as const;
export type PanelTab = (typeof PANEL_TABS)[number];

export const PANEL_PARAM = "onglet";

/** Adresse d'un onglet des outils de la carte ; « Trace », l'onglet par défaut, garde l'adresse nue. */
export const panelHref = (tab: PanelTab) => (tab === "trace" ? "/fr/carte/outils" : `/fr/carte/outils?${PANEL_PARAM}=${tab}`);

/** Les anciens onglets « Couches » et « Lieux » sont réunis dans « Explorer » : leurs adresses y mènent encore. */
const OLD_ADDRESSES: Record<string, PanelTab> = { couches: "explorer", lieux: "explorer" };

/** Sortie gardée à montrer dans la liste (`?onglet=sortie&suivi=<id>`) : sa fiche de changements prend le focus. */
export const SAVED_PARAM = "suivi";
/** Le même geste quand la liste est déjà à l'écran : `detail` est l'identifiant de la sortie. */
export const SHOW_FOLLOW_EVENT = "alpisafe:voir-suivi";

export const PANEL_SECTION_PARAM = "section";
export type ExploreView = "chercher" | "couches";
/** Les lignes d'« Explorer » qu'une adresse peut demander dépliées, avec la vue qui les porte. */
const SECTIONS: Record<string, ExploreView> = {
  refuges: "chercher", ski: "chercher", webcams: "chercher", massifs: "chercher",
  meteo: "couches", pentes: "couches", glaciers: "couches", topo: "couches",
};

/** Vue et ligne d'« Explorer » demandées par l'adresse ; `null` quand elle n'en demande aucune. */
export function parsePanelSection(value: string | null, section: string | null): { view: ExploreView; section: string | null } | null {
  if (value !== "explorer" && value !== "couches" && value !== "lieux") return null;
  if (section && Object.hasOwn(SECTIONS, section)) return { view: SECTIONS[section], section };
  if (value === "explorer") return null;
  return { view: value === "couches" ? "couches" : "chercher", section: null };
}

/** Une valeur inconnue, ou la météo quand elle n'est pas branchée, ouvre « Trace ». */
export function parsePanelTab(value: string | null, weatherEnabled: boolean): PanelTab {
  const tab = PANEL_TABS.find((known) => known === value) ?? (value ? OLD_ADDRESSES[value] : undefined) ?? "trace";
  return tab === "meteo" && !weatherEnabled ? "trace" : tab;
}

/** Un onglet du haut déjà courant ne change pas l'adresse : il demande alors au panneau de se montrer. */
export const PANEL_SHOW_EVENT = "alpisafe:panneau";
