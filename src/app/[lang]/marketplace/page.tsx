import type { Metadata } from "next";
import Link from "next/link";
import { JsonLd } from "@/components/JsonLd";
import { SiteFooter } from "@/components/SiteFooter";
import { TextPage } from "@/components/TextPage";
import { breadcrumbJsonLd, pageMetadata } from "@/seo/site";

export const metadata: Metadata = {
  ...pageMetadata({
    path: "/fr/marketplace",
    title: "Marketplace montagne : pas encore ouverte",
    description: "La place de marché d’AlpiSafe n’est pas ouverte : voici ce qui est prévu pour le matériel d’occasion entre pratiquants.",
  }),
  // Rien à trouver ici tant que le service n'existe pas : hors des moteurs de recherche et du sitemap.
  robots: { index: false, follow: false },
};

export default function MarketplacePage() {
  return (
    <>
      <JsonLd data={breadcrumbJsonLd([{ name: "Accueil", path: "/fr" }, { name: "Marketplace", path: "/fr/marketplace" }])} />
      <TextPage
        eyebrow="Marketplace"
        title="Marketplace : pas encore ouverte"
        notice={<p className="notice">Il n’y a ici ni annonce, ni compte, ni paiement, et rien à remplir. Aucune date d’ouverture n’est annoncée.</p>}
        summary={[{ id: "prevu", label: "Ce qui est prévu" }, { id: "protege", label: "Le matériel qui protège" }, { id: "attendant", label: "En attendant" }]}
      >
        <section aria-labelledby="prevu">
        <h2 id="prevu">Ce qui est prévu</h2>
        <p>Acheter et vendre du matériel d’occasion entre pratiquants, avec une mise en relation, sans paiement sur AlpiSafe dans un premier temps.</p>
        <ul>
          <li>Des annonces que tu publies, modifies et retires : photos, description, prix, marque, modèle, taille et état que tu déclares.</li>
          <li>Randonnée, alpinisme, escalade, ski de randonnée, bivouac, vêtements, chaussures et sacs.</li>
          <li>Recherche, filtres, favoris et messages privés.</li>
          <li>Signalement, blocage et modération.</li>
          <li>La commune ou la vallée sur la carte, jamais l’adresse. La position enregistrée dans les photos sera retirée avant leur publication.</li>
        </ul>
        </section>
        <section aria-labelledby="protege">
        <h2 id="protege">Le matériel qui protège</h2>
        <ul>
          <li>Les catégories autorisées, restreintes et interdites seront écrites avant l’ouverture.</li>
          <li>Les équipements de protection et de secours sensibles dont l’état ou la provenance ne peuvent pas être établis seront refusés par défaut.</li>
          <li>Une photo, un âge déclaré ou une facture ne certifient ni un état ni une compatibilité : AlpiSafe n’en tirera aucune garantie.</li>
        </ul>
        </section>
        <section aria-labelledby="attendant">
        <h2 id="attendant">En attendant</h2>
        <p><Link href="/fr/carte?onglet=sortie">Prépare ta prochaine sortie</Link> ou <Link href="/fr/carte">explore la carte</Link>.</p>
        </section>
      </TextPage>
      <SiteFooter />
    </>
  );
}
