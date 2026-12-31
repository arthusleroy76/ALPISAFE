import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { JsonLd } from "@/shared/seo/JsonLd";
import { PageTop } from "@/features/meteo-avalanches/meteo/composants/PageTop";
import { WebcamsView } from "@/features/webcams/composants/WebcamsView";
import { webcamsConfigured } from "@/features/webcams/donnees/webcams-server";
import { breadcrumbJsonLd, pageMetadata } from "@/shared/seo/site";

export const metadata: Metadata = pageMetadata({
  path: "/fr/meteo/webcams",
  title: "Webcams de montagne autour d’un lieu",
  description: "Les webcams recensées par Windy autour d’un lieu ou d’un massif des Alpes ou des Pyrénées, chaque image avec sa date et un lien vers sa page.",
});

export default function MeteoWebcamsPage() {
  if (!webcamsConfigured) notFound();
  return (
    <>
      <PageTop />
      <JsonLd data={breadcrumbJsonLd([{ name: "Accueil", path: "/fr" }, { name: "Météo", path: "/fr/meteo" }, { name: "Webcams", path: "/fr/meteo/webcams" }])} />
      <WebcamsView />
    </>
  );
}
