import type { Metadata } from "next";
import { JsonLd } from "@/components/JsonLd";
import { AvalancheView } from "@/components/meteo/AvalancheView";
import { braConfigured } from "@/lib/bra-server";
import { breadcrumbJsonLd, pageMetadata } from "@/seo/site";

export const metadata: Metadata = pageMetadata({
  path: "/fr/meteo/avalanche",
  title: "Bulletins d’avalanche officiels d’un lieu",
  description: "Le bulletin d’avalanche officiel qui couvre un lieu ou un massif : SLF, Météo-France ou Euregio, avec sa source et sa validité.",
});

export default function MeteoAvalanchePage() {
  return (
    <>
      <JsonLd data={breadcrumbJsonLd([{ name: "Accueil", path: "/fr" }, { name: "Météo", path: "/fr/meteo" }, { name: "Avalanche", path: "/fr/meteo/avalanche" }])} />
      <AvalancheView braAvailable={braConfigured} />
    </>
  );
}
