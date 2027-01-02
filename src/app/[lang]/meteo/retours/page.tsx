import type { Metadata } from "next";
import { JsonLd } from "@/shared/seo/JsonLd";
import { PageTop } from "@/features/meteo-avalanches/meteo/composants/PageTop";
import { StoriesView } from "@/features/meteo-avalanches/meteo/composants/StoriesView";
import { breadcrumbJsonLd, pageMetadata } from "@/shared/seo/site";

export const metadata: Metadata = pageMetadata({
  path: "/fr/meteo/retours",
  title: "Retours de sorties en montagne : où les lire",
  description: "Des liens vers les sites où des pratiquants racontent leurs sorties, et de quoi noter ton propre retour dans une sortie gardée sur ton appareil.",
});

export default function MeteoRetoursPage() {
  return (
    <>
      <PageTop />
      <JsonLd data={breadcrumbJsonLd([{ name: "Accueil", path: "/fr" }, { name: "Météo", path: "/fr/meteo" }, { name: "Retours", path: "/fr/meteo/retours" }])} />
      <StoriesView />
    </>
  );
}
