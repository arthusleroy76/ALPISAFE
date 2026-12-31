import type { Metadata } from "next";
import { JsonLd } from "@/shared/seo/JsonLd";
import { AvalancheView } from "@/features/meteo-avalanches/avalanches/composants/AvalancheView";
import { braConfigured } from "@/features/meteo-avalanches/avalanches/donnees/bra-server";
import { PageTop } from "@/features/meteo-avalanches/meteo/composants/PageTop";
import { breadcrumbJsonLd, pageMetadata } from "@/shared/seo/site";

export const metadata: Metadata = pageMetadata({
  path: "/fr/meteo/avalanche",
  title: "Bulletins d’avalanche officiels d’un lieu",
  description: "Le bulletin d’avalanche officiel qui couvre un lieu ou un massif : SLF, Météo-France, Euregio, AINEVA (Italie) ou Val d’Aran, avec sa source et sa validité.",
});

export default function MeteoAvalanchePage() {
  return (
    <>
      <PageTop />
      <JsonLd data={breadcrumbJsonLd([{ name: "Accueil", path: "/fr" }, { name: "Météo", path: "/fr/meteo" }, { name: "Avalanche", path: "/fr/meteo/avalanche" }])} />
      <AvalancheView braAvailable={braConfigured} />
    </>
  );
}
