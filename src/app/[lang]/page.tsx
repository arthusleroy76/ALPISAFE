import type { Metadata } from "next";
import Link from "next/link";
import { CONTOUR_CAPTION, ContourArt } from "@/components/ContourArt";
import { JsonLd } from "@/components/JsonLd";
import { SiteFooter } from "@/components/SiteFooter";
import { Icon } from "@/components/ui/Icon";
import { pageMetadata, websiteJsonLd } from "@/seo/site";

const DESCRIPTION = "Carte des Alpes en 2D et en 3D, fond IGN en France, import de trace GPX et profil altimétrique synchronisé. Prototype gratuit, sans compte.";

export const metadata: Metadata = {
  ...pageMetadata({ path: "/fr", title: "AlpiSafe : carte des Alpes 3D et trace GPX", description: DESCRIPTION }),
  title: { absolute: "AlpiSafe : carte des Alpes 3D et trace GPX" },
};

export default function HomePage() {
  return (
    <>
      <JsonLd data={websiteJsonLd(DESCRIPTION)} />
      <section className="hero" aria-labelledby="accroche">
        <ContourArt className="hero-art" />
        <div className="hero-content">
          <h1 id="accroche">Lis la montagne avant d’y aller.</h1>
          <p className="lead">Une carte des Alpes en 2D et en 3D, ta trace GPX et son profil, côte à côte. Sans compte, et ton fichier reste sur ton appareil.</p>
        </div>
        <ul className="entries">
          <li className="entry entry-primary">
            <h2>Explorer les Alpes</h2>
            <p>Fond Topo Alpes sur tout l’arc alpin, Plan IGN en France, relief réel en 3D.</p>
            <Link href="/fr/carte" className="button button-primary">Ouvrir la carte <Icon name="arrow" /></Link>
          </li>
          <li className="entry">
            <h2>Préparer une sortie</h2>
            <p>Aujourd’hui : importe ta trace et lis distance, dénivelé et profil. Étapes, météo, bulletins et fiche de sortie ne sont pas encore là.</p>
            <Link href="/fr/carte" className="button">Commencer par ma trace</Link>
          </li>
          <li className="entry entry-soon">
            <h2>Acheter ou vendre du matériel</h2>
            <p>La place de marché montagne n’est pas ouverte : aucune annonce n’est publiée.</p>
            <p className="status">En préparation</p>
          </li>
        </ul>
        <p className="credit">{CONTOUR_CAPTION}</p>
      </section>

      <section className="prose" aria-labelledby="aujourdhui">
        <h2 id="aujourdhui">Ce que la carte fait aujourd’hui</h2>
        <ul>
          <li>Bascule entre la 2D et la 3D sans perdre ta zone, tes couches ni ta trace. La 3D utilise un modèle numérique de terrain, sans exagérer le relief.</li>
          <li>Affiche le Plan IGN là où il existe et passe sur Topo Alpes ailleurs, en le disant.</li>
          <li>Lit un fichier GPX dans ton navigateur : distance, montée, descente, profil, coupures et altitudes manquantes signalées.</li>
          <li>Relie le profil et la carte, à la souris, au doigt ou au clavier.</li>
        </ul>
        <h2>Ce qu’AlpiSafe ne fait pas</h2>
        <p>Il n’y a ni météo, ni bulletin d’avalanche, ni suivi GPS pour l’instant. Aucune trace n’est vérifiée sur le terrain et aucune couleur ne signifie « sûr ». <Link href="/fr/securite">Lire les limites en détail</Link>.</p>
      </section>
      <SiteFooter />
    </>
  );
}
