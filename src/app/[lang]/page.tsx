import type { Metadata, Viewport } from "next";
import Link from "next/link";
import type { CSSProperties } from "react";
import { ContourArt } from "@/components/ContourArt";
import { HomeExperience } from "@/components/home/HomeExperience";
import { KineticText } from "@/components/home/KineticText";
import { JsonLd } from "@/components/JsonLd";
import { SiteFooter } from "@/components/SiteFooter";
import { Icon } from "@/components/ui/Icon";
import { bulletinAvailable, providers } from "@/providers";
import { pageMetadata, websiteJsonLd } from "@/seo/site";
import "./accueil.css";

const DESCRIPTION = "Carte des Alpes en 2D et en 3D, fond IGN en France, import de trace GPX et profil altimétrique synchronisé. Prototype gratuit, sans compte.";

export const metadata: Metadata = {
  ...pageMetadata({ path: "/fr", title: "AlpiSafe : carte des Alpes 3D et trace GPX", description: DESCRIPTION }),
  title: { absolute: "AlpiSafe : carte des Alpes 3D et trace GPX" },
};

export const viewport: Viewport = { themeColor: "#000000" };

/** Décalage d'apparition entre cartes voisines. */
const delay = (i: number) => ({ "--d": `${i * 110}ms` }) as CSSProperties;

/** Accroche et trois portes d'entrée, visibles dès le haut de page. */
function Hero() {
  return (
    <section className="hero etage" data-etage="" aria-labelledby="accroche">
      <div className="hero-intro">
        <KineticText as="h1" id="accroche" text="Lis la montagne avant d’y aller." />
        <p className="lead revele">Une carte des Alpes en 2D et en 3D, ta trace GPX et son profil, côte à côte. Sans compte, et ton fichier reste sur ton appareil.</p>
        <div className="tourner" role="group" aria-label="Rotation du relief">
          <span aria-hidden="true">Glisse pour tourner</span>
          <button type="button" data-tourner="-15" aria-label="Tourner le relief vers la gauche"><Icon name="rotateLeft" /></button>
          <button type="button" data-tourner="15" aria-label="Tourner le relief vers la droite"><Icon name="rotateRight" /></button>
        </div>
      </div>
      <ul className="entries">
        <li className="entry entry-primary carte revele" style={delay(0)}>
          <KineticText as="h2" text="Explorer les Alpes" />
          <p>Topo Alpes sur tout l’arc alpin, Plan IGN en France, relief réel en 3D.</p>
          <Link href="/fr/carte" className="button button-primary">Ouvrir la carte <Icon name="arrow" /></Link>
        </li>
        <li className="entry carte revele" style={delay(1)}>
          <KineticText as="h2" text="Préparer une sortie" />
          <p>Importe ta trace : profil, horaire estimé, points de passage et plan B. {bulletinAvailable ? "Météo d’un point et bulletin d’avalanche suisse sur la carte." : providers.weather.enabled ? "Prévision météo d’un point sur la carte ; les bulletins ne sont pas encore là." : "Météo et bulletins ne sont pas encore là."}</p>
          <Link href="/fr/carte" className="button">Commencer par ma trace</Link>
        </li>
        <li className="entry entry-soon carte revele" style={delay(2)}>
          <KineticText as="h2" text="Acheter ou vendre du matériel" />
          <p>Aucune annonce n’est publiée.</p>
          <p className="status">En préparation</p>
        </li>
      </ul>
    </section>
  );
}

/** Les étapes que le point rouge traverse : chacune dit ce qui existe vraiment aujourd'hui. */
function Story() {
  return (
    <>
      <ol className="etapes">
        <li className="etape etage" data-etage="">
          <div className="carte revele">
            <p className="statut statut-ok">Disponible</p>
            <KineticText as="h2" text="Explorer en 2D et en 3D" />
            <ul>
              <li>Passe de la 2D à la 3D sans perdre ta zone, tes couches ni ta trace. La carte n’exagère pas le relief.</li>
              <li>Le Plan IGN s’affiche là où il existe ; ailleurs, Topo Alpes prend le relais, et la carte le dit.</li>
            </ul>
            <Link href="/fr/carte" className="button button-primary">Aller à la carte <Icon name="arrow" /></Link>
          </div>
        </li>
        <li className="etape etage" data-etage="">
          <div className="carte revele">
            <p className="statut statut-partiel">En partie disponible</p>
            <KineticText as="h2" text="Préparer avec ta trace" />
            <ul>
              <li>Ton fichier GPX est lu dans ton navigateur : distance, montée, descente, profil, coupures et altitudes manquantes signalées.</li>
              <li>Le profil et la carte répondent ensemble, à la souris, au doigt ou au clavier.</li>
              <li>Horaire estimé, étapes, variante et plan B ; la sortie se garde sur ton appareil si tu le demandes.</li>
            </ul>
            <p className="hint">Pas encore là : {providers.weather.enabled ? "météo le long de ta trace" : "météo"}, {bulletinAvailable ? "bulletins d’avalanche hors de Suisse" : "bulletins d’avalanche"}.</p>
            <Link href="/fr/carte" className="button">Importer ma trace</Link>
          </div>
        </li>
        <li className="etape etage" data-etage="">
          <div className="carte revele">
            <p className="statut statut-bientot">En préparation</p>
            <KineticText as="h2" text="Partager avec tes proches" />
            <p>Envoyer le lien d’une sortie ou suivre une position n’est pas encore possible : aujourd’hui, rien n’est partagé.</p>
          </div>
        </li>
        <li className="etape etage" data-etage="">
          <div className="carte revele">
            <p className="statut statut-bientot">En préparation</p>
            <KineticText as="h2" text="Vendre et acheter entre pratiquants" />
            <p>La place de marché montagne n’est pas ouverte : aucune annonce n’est publiée.</p>
          </div>
        </li>
      </ol>
      <section className="limites etage" data-etage="" aria-labelledby="limites">
        <div className="carte revele">
          <KineticText as="h2" id="limites" text="Ce qu’AlpiSafe ne fait pas" />
          <p>{bulletinAvailable ? "La météo se limite à la prévision d’un point, et le bulletin d’avalanche à la Suisse et au Liechtenstein ; pas encore de suivi GPS." : providers.weather.enabled ? "La météo se limite à la prévision d’un point ; il n’y a ni bulletin d’avalanche, ni suivi GPS pour l’instant." : "Il n’y a ni météo, ni bulletin d’avalanche, ni suivi GPS pour l’instant."} Aucune trace n’est vérifiée sur le terrain et aucune couleur ne signifie « sûr ». <Link href="/fr/securite">Lire les limites en détail</Link>.</p>
        </div>
      </section>
    </>
  );
}

export default function HomePage() {
  return (
    <>
      <JsonLd data={websiteJsonLd(DESCRIPTION)} />
      <HomeExperience backdrop={<ContourArt className="hero-art" />}>
        <Hero />
        <Story />
      </HomeExperience>
      <SiteFooter />
    </>
  );
}
