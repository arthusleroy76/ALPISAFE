import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { CatalogueView } from "@/features/refuges/composants/catalogue/CatalogueView";
import { catalogueTexts as t, refugeLabels } from "@/shared/i18n/fr-refuges-catalogue";
import { providers } from "@/shared/providers";
import { JsonLd } from "@/shared/seo/JsonLd";
import { breadcrumbJsonLd, pageMetadata } from "@/shared/seo/site";
import "@/features/refuges/catalogue.css";

export const metadata: Metadata = pageMetadata({
  path: "/fr/refuges",
  title: "Refuges et abris des Alpes et des Pyrénées",
  description: "Carte et liste des refuges, cabanes, abris et bivouacs d’après OpenStreetMap : altitude, services signalés, source et date de chaque fiche.",
});

export default function RefugesPage() {
  if (!providers.catalogue.enabled) notFound();
  return (
    <>
      <JsonLd data={breadcrumbJsonLd([{ name: "Accueil", path: "/fr" }, { name: t.title, path: "/fr/refuges" }])} />
      <CatalogueView
        intro={
          <>
            <h1>{t.title}</h1>
            <p>{t.intro}</p>
            <p className="notice notice-warn">{refugeLabels.notRescue}</p>
            <noscript><p className="notice notice-warn">{t.noScript}</p></noscript>
          </>
        }
      />
    </>
  );
}
