import { fr } from "@/shared/i18n/fr";
import { frConditions } from "@/shared/i18n/fr-conditions";

export type ToolPage = { path: string; title: string; lede: string; label: string };

/** Les outils publiés, dans l'ordre de présentation. Un futur outil s'ajoute ici, et nulle part ailleurs. */
export function toolPages(enabled: { weather: boolean; refuges: boolean; conditions?: boolean }): ToolPage[] {
  return [
    { path: "/fr/outils/gpx", title: fr.outilGpxPage.title, lede: fr.outilGpxPage.lede, label: "Lire une trace GPX" },
    ...(enabled.weather
      ? [{ path: "/fr/outils/meteo-montagne", title: fr.outilMeteoPage.title, lede: fr.outilMeteoPage.lede, label: "Préparer la météo d’une sortie" }]
      : []),
    ...(enabled.refuges
      ? [{ path: "/fr/outils/refuges", title: fr.outilRefugesPage.title, lede: fr.outilRefugesPage.lede, label: "Trouver un refuge" }]
      : []),
    { path: "/fr/outils/sac-et-checklist", title: fr.outilSacPage.title, lede: fr.outilSacPage.lede, label: "Préparer son sac et sa checklist" },
    ...(enabled.conditions
      ? [{ path: "/fr/outils/debits-et-glace", title: frConditions.page.title, lede: frConditions.tool.lede, label: frConditions.page.label }]
      : []),
  ];
}
