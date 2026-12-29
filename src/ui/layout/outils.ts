import { frPages } from "@/shared/i18n/fr-pages-outils";
import { elsewhereTexts } from "@/shared/i18n/fr-elsewhere";
import { frConditions } from "@/shared/i18n/fr-conditions";

export type ToolPage = { path: string; title: string; lede: string; label: string };

/** Les outils publiés, dans l'ordre de présentation. Un futur outil s'ajoute ici, et nulle part ailleurs. */
export function toolPages(enabled: { weather: boolean; refuges: boolean; conditions?: boolean; catalogue?: boolean }): ToolPage[] {
  return [
    { path: "/fr/outils/gpx", title: frPages.outilGpxPage.title, lede: frPages.outilGpxPage.lede, label: "Lire une trace GPX" },
    ...(enabled.weather
      ? [{ path: "/fr/outils/meteo-montagne", title: frPages.outilMeteoPage.title, lede: frPages.outilMeteoPage.lede, label: "Préparer la météo d’une sortie" }]
      : []),
    ...(enabled.refuges
      ? [{ path: "/fr/outils/refuges", title: frPages.outilRefugesPage.title, lede: enabled.catalogue === false ? frPages.outilRefugesPage.sansCatalogue.lede : frPages.outilRefugesPage.lede, label: "Trouver un refuge" }]
      : []),
    { path: "/fr/outils/sac-et-checklist", title: frPages.outilSacPage.title, lede: frPages.outilSacPage.lede, label: "Préparer son sac et sa checklist" },
    { path: "/fr/outils/sites-de-montagne", title: elsewhereTexts.page.toolTitle, lede: elsewhereTexts.page.toolLede, label: elsewhereTexts.page.toolLabel },
    ...(enabled.conditions
      ? [{ path: "/fr/outils/debits-et-glace", title: frConditions.page.title, lede: frConditions.tool.lede, label: frConditions.page.label }]
      : []),
  ];
}
