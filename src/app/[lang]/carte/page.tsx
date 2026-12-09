import type { Metadata } from "next";
import { JsonLd } from "@/components/JsonLd";
import { MapExplorer } from "@/components/map/MapExplorer";
import { braConfigured } from "@/lib/bra-server";
import { webcamsConfigured } from "@/lib/webcams-server";
import { breadcrumbJsonLd, pageMetadata } from "@/seo/site";

export const metadata: Metadata = pageMetadata({
  path: "/fr/carte",
  title: "Carte des Alpes 2D et 3D avec import GPX",
  description: "Explore les Alpes sur une carte topographique 2D ou 3D, avec le Plan IGN en France. Importe ta trace GPX et lis son profil altimétrique.",
});

export default function MapPage() {
  return (
    <>
      <JsonLd data={breadcrumbJsonLd([{ name: "Accueil", path: "/fr" }, { name: "Carte", path: "/fr/carte" }])} />
      <MapExplorer
        webcamsAvailable={webcamsConfigured}
        braAvailable={braConfigured}
        intro={
          <div className="panel-intro">
            <h1>Carte des Alpes en 2D et 3D</h1>
            <p>Plan IGN en France, Topo Alpes partout. Importe une trace GPX pour la voir sur le relief et lire son profil.</p>
            <noscript><p className="notice notice-warn">La carte interactive et l’import GPX ont besoin de JavaScript.</p></noscript>
          </div>
        }
      />
    </>
  );
}
