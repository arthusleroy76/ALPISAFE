import type { Metadata } from "next";
import { JsonLd } from "@/components/JsonLd";
import { AddToOuting } from "@/components/meteo/AddToOuting";
import { ForecastView } from "@/components/meteo/ForecastView";
import { breadcrumbJsonLd, pageMetadata } from "@/seo/site";

export const metadata: Metadata = pageMetadata({
  path: "/fr/meteo",
  title: "Météo en montagne : prévision d’un lieu",
  description: "Prévision sur sept jours d’un lieu ou d’un massif, heure par heure et comparaison de modèles, avec sa source et ses limites, sans ouvrir la carte.",
});

export default function MeteoPage() {
  return (
    <>
      <JsonLd data={breadcrumbJsonLd([{ name: "Accueil", path: "/fr" }, { name: "Météo", path: "/fr/meteo" }])} />
      <ForecastView />
      <AddToOuting />
    </>
  );
}
