import type { Metadata } from "next";
import { JsonLd } from "@/shared/seo/JsonLd";
import { AddToOuting } from "@/features/meteo-avalanches/meteo/composants/AddToOuting";
import { ForecastView } from "@/features/meteo-avalanches/meteo/composants/ForecastView";
import { PageTop } from "@/features/meteo-avalanches/meteo/composants/PageTop";
import { breadcrumbJsonLd, pageMetadata } from "@/shared/seo/site";

export const metadata: Metadata = pageMetadata({
  path: "/fr/meteo",
  title: "Météo en montagne : prévision d’un lieu",
  description: "Prévision sur sept jours d’un lieu ou d’un massif, heure par heure et comparaison de modèles, avec sa source et ses limites, sans ouvrir la carte.",
});

export default function MeteoPage() {
  return (
    <>
      <PageTop />
      <JsonLd data={breadcrumbJsonLd([{ name: "Accueil", path: "/fr" }, { name: "Météo", path: "/fr/meteo" }])} />
      <ForecastView />
      <AddToOuting />
    </>
  );
}
