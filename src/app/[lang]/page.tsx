import type { Metadata } from "next";
import Link from "next/link";
import { ContourArt } from "@/components/ContourArt";
import { HomeExperience } from "@/components/home/HomeExperience";
import { JsonLd } from "@/components/JsonLd";
import { SiteFooter } from "@/components/SiteFooter";
import { Icon } from "@/components/ui/Icon";
import { pageMetadata, websiteJsonLd } from "@/seo/site";
import "./accueil.css";

const DESCRIPTION = "Carte des Alpes en 2D et en 3D, fond IGN en France, import de trace GPX et profil altimétrique synchronisé. Prototype gratuit, sans compte.";

export const metadata: Metadata = {
  ...pageMetadata({ path: "/fr", title: "AlpiSafe : carte des Alpes 3D et trace GPX", description: DESCRIPTION }),
  title: { absolute: "AlpiSafe : carte des Alpes 3D et trace GPX" },
};

function Intro() {
  return (
    <div className="hero-intro">
      <h1 id="accroche">Lis la montagne avant d’y aller.</h1>
      <p className="lead">Une carte des Alpes en 2D et en 3D, ta trace GPX et son profil, côte à côte. Sans compte, et ton fichier reste sur ton appareil.</p>
    </div>
  );
}

/** Les trois portes d'entrée, visibles dès le haut de page. */
function Entries() {
  return (
    <ul className="entries">
      <li className="entry entry-primary">
        <h2>Explorer les Alpes</h2>
        <p>Topo Alpes sur tout l’arc alpin, Plan IGN en France, relief réel en 3D.</p>
        <Link href="/fr/carte" className="button button-primary">Ouvrir la carte <Icon name="arrow" /></Link>
      </li>
      <li className="entry">
        <h2>Préparer une sortie</h2>
        <p>Importe ta trace et lis distance, dénivelé et profil. Météo et bulletins ne sont pas encore là.</p>
        <Link href="/fr/carte" className="button">Commencer par ma trace</Link>
      </li>
      <li className="entry entry-soon">
        <h2>Acheter ou vendre du matériel</h2>
        <p>Aucune annonce n’est publiée.</p>
        <p className="status">En préparation</p>
      </li>
    </ul>
  );
}

/** Le récit que le fil rouge accompagne : chaque étape dit ce qui existe vraiment aujourd'hui. */
function Story() {
  return (
    <>
      <ol className="etapes">
        <li className="etape" data-fil-etape="">
          <p className="statut statut-ok">Disponible</p>
          <h2>Explorer en 2D et en 3D</h2>
          <ul>
            <li>Passe de la 2D à la 3D sans perdre ta zone, tes couches ni ta trace. La carte n’exagère pas le relief.</li>
            <li>Le Plan IGN s’affiche là où il existe ; ailleurs, Topo Alpes prend le relais, et la carte le dit.</li>
          </ul>
          <Link href="/fr/carte" className="button button-primary">Aller à la carte <Icon name="arrow" /></Link>
        </li>
        <li className="etape" data-fil-etape="">
          <p className="statut statut-partiel">En partie disponible</p>
          <h2>Préparer avec ta trace</h2>
          <ul>
            <li>Ton fichier GPX est lu dans ton navigateur : distance, montée, descente, profil, coupures et altitudes manquantes signalées.</li>
            <li>Le profil et la carte répondent ensemble, à la souris, au doigt ou au clavier.</li>
          </ul>
          <p className="hint">Pas encore là : étapes, météo, bulletins d’avalanche, fiche de sortie.</p>
          <Link href="/fr/carte" className="button">Importer ma trace</Link>
        </li>
        <li className="etape" data-fil-etape="">
          <p className="statut statut-bientot">En préparation</p>
          <h2>Partager avec tes proches</h2>
          <p>Envoyer le lien d’une sortie ou suivre une position n’est pas encore possible : aujourd’hui, rien n’est partagé.</p>
        </li>
        <li className="etape" data-fil-etape="">
          <p className="statut statut-bientot">En préparation</p>
          <h2>Vendre et acheter entre pratiquants</h2>
          <p>La place de marché montagne n’est pas ouverte : aucune annonce n’est publiée.</p>
        </li>
      </ol>
      <section className="limites" aria-labelledby="limites">
        <h2 id="limites">Ce qu’AlpiSafe ne fait pas</h2>
        <p>Il n’y a ni météo, ni bulletin d’avalanche, ni suivi GPS pour l’instant. Aucune trace n’est vérifiée sur le terrain et aucune couleur ne signifie « sûr ». <Link href="/fr/securite">Lire les limites en détail</Link>.</p>
      </section>
    </>
  );
}

export default function HomePage() {
  return (
    <>
      <JsonLd data={websiteJsonLd(DESCRIPTION)} />
      <HomeExperience backdrop={<ContourArt className="hero-art" />} intro={<Intro />} entries={<Entries />} story={<Story />} />
      <SiteFooter />
    </>
  );
}
