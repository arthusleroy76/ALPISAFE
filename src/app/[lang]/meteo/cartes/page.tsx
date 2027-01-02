import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { PageTop } from "@/features/meteo-avalanches/meteo/composants/PageTop";
import { WeatherMapsView } from "@/features/meteo-avalanches/meteo/composants/WeatherMapsView";
import { availableWeatherLayers } from "@/features/meteo-avalanches/meteo/logique/layer-state";
import { providers } from "@/shared/providers";
import { JsonLd } from "@/shared/seo/JsonLd";
import { breadcrumbJsonLd, pageMetadata } from "@/shared/seo/site";
import "@/features/meteo-avalanches/meteo/cartes.css";

export const metadata: Metadata = pageMetadata({
  path: "/fr/meteo/cartes",
  title: "Radar de pluie et cartes météo en montagne",
  description: "Radar des précipitations, nuages et neige vus du satellite, pluie, vent et température prévus sur la carte, chaque image avec son heure et sa source.",
});

export default function MeteoCartesPage() {
  if (availableWeatherLayers(providers).length === 0) notFound();
  return (
    <>
      <PageTop />
      <JsonLd data={breadcrumbJsonLd([{ name: "Accueil", path: "/fr" }, { name: "Météo", path: "/fr/meteo" }, { name: "Cartes", path: "/fr/meteo/cartes" }])} />
      <WeatherMapsView />
    </>
  );
}
