import type { Metadata } from "next";
import { JsonLd } from "@/components/JsonLd";
import { MapExplorer } from "@/components/map/MapExplorer";
import { braConfigured } from "@/lib/bra-server";
import { webcamsConfigured } from "@/lib/webcams-server";
import { breadcrumbJsonLd, pageMetadata } from "@/seo/site";

/** L'ancienne carte complète, hors du menu et du plan du site : les anciens liens et les alertes y mènent. */
export const metadata: Metadata = {
  ...pageMetadata({
    path: "/fr/carte/outils",
    title: "Outils de la carte : GPX, calques, 2D et 3D",
    description: "Les outils de la carte AlpiSafe : trace GPX et profil, tracé à la main, calques, refuges et webcams.",
  }),
  robots: { index: false, follow: false },
};

export default function MapToolsPage() {
  return (
    <>
      <JsonLd data={breadcrumbJsonLd([{ name: "Accueil", path: "/fr" }, { name: "Carte", path: "/fr/carte" }, { name: "Outils", path: "/fr/carte/outils" }])} />
      <MapExplorer
        webcamsAvailable={webcamsConfigured}
        braAvailable={braConfigured}
        intro={
          <div className="panel-intro">
            <h1>Outils de la carte</h1>
            <noscript><p className="notice notice-warn">La carte interactive et l’import GPX ont besoin de JavaScript.</p></noscript>
          </div>
        }
      />
    </>
  );
}
