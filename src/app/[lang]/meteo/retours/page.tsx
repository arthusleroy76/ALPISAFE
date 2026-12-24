import type { Metadata } from "next";
import { JsonLd } from "@/components/JsonLd";
import { StoriesView } from "@/components/meteo/StoriesView";
import { breadcrumbJsonLd, pageMetadata } from "@/seo/site";

export const metadata: Metadata = pageMetadata({
  path: "/fr/meteo/retours",
  title: "Retours de sorties en montagne : où les lire",
  description: "Des liens vers les sites où des pratiquants racontent leurs sorties, et de quoi noter ton propre retour dans une sortie gardée sur ton appareil.",
});

export default function MeteoRetoursPage() {
  return (
    <>
      <JsonLd data={breadcrumbJsonLd([{ name: "Accueil", path: "/fr" }, { name: "Météo", path: "/fr/meteo" }, { name: "Retours", path: "/fr/meteo/retours" }])} />
      <StoriesView />
    </>
  );
}
