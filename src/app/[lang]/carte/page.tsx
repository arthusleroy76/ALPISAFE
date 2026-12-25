import type { Metadata } from "next";
import { JsonLd } from "@/shared/seo/JsonLd";
import { SimpleMap } from "@/features/carte/composants/SimpleMap";
import { carteTexts as t } from "@/shared/i18n/fr-carte";
import { breadcrumbJsonLd, pageMetadata } from "@/shared/seo/site";
import "@/features/carte/carte.css";

export const metadata: Metadata = pageMetadata({
  path: "/fr/carte",
  title: "Carte des Alpes : chercher un lieu",
  description: "Cherche un col, un sommet ou un refuge, regarde-le sur la carte des Alpes, puis commence à préparer ta sortie.",
});

export default function MapPage() {
  return (
    <>
      <JsonLd data={breadcrumbJsonLd([{ name: "Accueil", path: "/fr" }, { name: "Carte", path: "/fr/carte" }])} />
      <SimpleMap
        intro={
          <>
            <h1 className="sr-only">{t.title}</h1>
            <noscript><p className="notice notice-warn">{t.noScript}</p></noscript>
          </>
        }
      />
    </>
  );
}
