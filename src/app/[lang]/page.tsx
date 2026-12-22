import type { Metadata, Viewport } from "next";
import { ContourArt } from "@/components/ContourArt";
import { HomeExperience } from "@/components/home/HomeExperience";
import { KineticText } from "@/components/home/KineticText";
import { JsonLd } from "@/components/JsonLd";
import { SiteFooter } from "@/components/SiteFooter";
import { Icon } from "@/components/ui/Icon";
import { IntentLink } from "@/components/ui/IntentLink";
import { panelHref } from "@/domain/map/panel-tab";
import { bulletinAvailable, providers } from "@/providers";
import { pageMetadata, websiteJsonLd } from "@/seo/site";
import "./accueil.css";

const DESCRIPTION = "Carte des Alpes en 2D et en 3D, fond IGN en France, import de trace GPX et profil altimétrique synchronisé. Prototype gratuit, sans compte.";

export const metadata: Metadata = {
  ...pageMetadata({ path: "/fr", title: "AlpiSafe : carte des Alpes 3D et trace GPX", description: DESCRIPTION }),
  title: { absolute: "AlpiSafe : carte des Alpes 3D et trace GPX" },
};

export const viewport: Viewport = { themeColor: "#000000" };

/** Accroche géante posée sur la scène, phrase d'appui et accès à la carte, badge qui invite à défiler. */
function Hero() {
  return (
    <section className="hero etage" data-etage="" aria-labelledby="accroche">
      <KineticText as="h1" id="accroche" text="Lis la montagne avant d’y aller." />
      <div className="hero-appui">
        <p className="lead revele">Une carte des Alpes en 2D et en 3D, ta trace GPX et son profil, côte à côte. Sans compte, et ton fichier reste sur ton appareil.</p>
        <IntentLink href="/fr/carte" className="button revele">Ouvrir la carte <Icon name="arrow" /></IntentLink>
        <div className="tourner" role="group" aria-label="Rotation du relief">
          <span aria-hidden="true">Glisse pour tourner</span>
          <button type="button" data-tourner="-15" aria-label="Tourner le relief vers la gauche"><Icon name="rotateLeft" /></button>
          <button type="button" data-tourner="15" aria-label="Tourner le relief vers la droite"><Icon name="rotateRight" /></button>
        </div>
      </div>
      <svg className="badge-defile" viewBox="0 0 100 100" aria-hidden="true" focusable="false">
        <defs><path id="badge-cercle" d="M50 50 m-38 0 a38 38 0 1 1 76 0 a38 38 0 1 1 -76 0" /></defs>
        <text fontSize="9.5" letterSpacing="2.2" fill="currentColor"><textPath href="#badge-cercle">DÉFILE · DÉFILE · DÉFILE · DÉFILE ·</textPath></text>
        <path d="M50 40 v20 m-6 -6 l6 6 l6 -6" stroke="currentColor" fill="none" strokeWidth="1" />
      </svg>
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
            <span className="num" aria-hidden="true">01</span>
            <p className="statut statut-ok">Disponible</p>
            <KineticText as="h2" text="Explorer en 2D et en 3D" />
            <ul>
              <li>Passe de la 2D à la 3D sans perdre ta zone, tes couches ni ta trace. La carte n’exagère pas le relief.</li>
              <li>Le Plan IGN s’affiche là où il existe ; ailleurs, Topo Alpes prend le relais, et la carte le dit.</li>
            </ul>
            <IntentLink href="/fr/carte" className="button button-primary">Aller à la carte <Icon name="arrow" /></IntentLink>
          </div>
        </li>
        <li className="etape etage" data-etage="">
          <div className="carte revele">
            <span className="num" aria-hidden="true">02</span>
            <p className="statut statut-partiel">En partie disponible</p>
            <KineticText as="h2" text="Préparer avec ta trace" />
            <ul>
              <li>Ton fichier GPX est lu dans ton navigateur : distance, montée, descente, profil, coupures et altitudes manquantes signalées.</li>
              <li>Le profil et la carte répondent ensemble, à la souris, au doigt ou au clavier.</li>
              <li>Horaire estimé, étapes, variante et plan B ; la sortie se garde sur ton appareil si tu le demandes.</li>
            </ul>
            <p className="hint">Pas encore là : {providers.weather.enabled ? "météo le long de ta trace" : "météo"}, {bulletinAvailable ? "bulletins d’avalanche hors de Suisse" : "bulletins d’avalanche"}.</p>
            <IntentLink href="/fr/carte" className="button">Importer ma trace</IntentLink>
          </div>
        </li>
        <li className="etape etage" data-etage="">
          <div className="carte revele">
            <span className="num" aria-hidden="true">03</span>
            <p className="statut statut-bientot">En préparation</p>
            <KineticText as="h2" text="Partager avec tes proches" />
            <p>Envoyer le lien d’une sortie ou suivre une position n’est pas encore possible : aujourd’hui, rien n’est partagé.</p>
          </div>
        </li>
        <li className="etape etage" data-etage="">
          <div className="carte revele">
            <span className="num" aria-hidden="true">04</span>
            <p className="statut statut-bientot">En préparation</p>
            <KineticText as="h2" text="Vendre et acheter entre pratiquants" />
            <p>La place de marché montagne n’est pas ouverte : aucune annonce n’est publiée.</p>
          </div>
        </li>
      </ol>
      <section className="manifeste etage" data-etage="" aria-labelledby="manifeste">
        <div className="revele">
          <p className="eyebrow">Ce que fait AlpiSafe</p>
          <h2 id="manifeste">Tout ce qu’on regarde avant de partir, <em>sur une seule page</em>, avec ce qui est connu, estimé ou à vérifier.</h2>
        </div>
      </section>
    </>
  );
}

type Door = { title: string; text: string; href?: string; status?: string };

/** Quatre lignes numérotées, en pleine largeur, sur une bande claire. Une ligne sans destination n'est pas un lien. */
function Doors() {
  const weather = providers.weather.enabled;
  const doors: Door[] = [
    { title: "Explorer les Alpes", text: "Topo Alpes sur tout l’arc alpin, Plan IGN en France, relief réel en 3D.", href: panelHref("trace") },
    { title: "Préparer une sortie", text: "Ta trace : profil, horaire estimé, points de passage, plan B, checklist.", href: panelHref("sortie") },
    weather
      ? { title: "Météo et avalanche", text: bulletinAvailable ? "Prévision d’un point et bulletin d’avalanche suisse, à la demande." : "Prévision d’un point, à la demande. Pas encore de bulletin d’avalanche.", href: panelHref("meteo") }
      : { title: "Météo et avalanche", text: "Ni prévision ni bulletin sur cette installation.", status: "Pas encore là" },
    { title: "Matériel", text: "Acheter ou vendre entre pratiquants.", status: "Pas encore ouvert" },
  ];
  return (
    <section className="portes clair" aria-labelledby="portes">
      <h2 id="portes" className="sr-only">Par où commencer</h2>
      <ol>
        {doors.map(({ title, text, href, status }, i) => {
          const inside = (
            <>
              <span className="num">{String(i + 1).padStart(2, "0")}</span>
              <h3>{title}</h3>
              <p>{text}</p>
              {status ? <span className="bientot">{status}</span> : null}
            </>
          );
          return (
            <li key={title} className="revele">
              {href ? <IntentLink href={href} className="porte">{inside}</IntentLink> : <div className="porte porte-bientot">{inside}</div>}
            </li>
          );
        })}
      </ol>
    </section>
  );
}

/** Bande noire : la limite dite en grand, puis en détail, et la page Sécurité. */
function Band() {
  return (
    <section className="bande" aria-labelledby="limites">
      <h2 id="limites" className="revele">Une carte ne dit pas <span>si</span> tu peux y aller.</h2>
      <div className="bande-bas revele">
        <p>{bulletinAvailable ? "La météo se limite à la prévision d’un point, et le bulletin d’avalanche à la Suisse et au Liechtenstein ; pas encore de suivi GPS." : providers.weather.enabled ? "La météo se limite à la prévision d’un point ; il n’y a ni bulletin d’avalanche, ni suivi GPS pour l’instant." : "Il n’y a ni météo, ni bulletin d’avalanche, ni suivi GPS pour l’instant."} Aucune trace n’est vérifiée sur le terrain et aucune couleur ne signifie « sûr ». La décision reste la tienne, sur place.</p>
        <IntentLink href="/fr/securite" className="button">Lire la page Sécurité</IntentLink>
      </div>
    </section>
  );
}

export default function HomePage() {
  return (
    <>
      <JsonLd data={websiteJsonLd(DESCRIPTION)} />
      <HomeExperience backdrop={<ContourArt className="hero-art" />}>
        <Hero />
        <Story />
        <Doors />
        <Band />
      </HomeExperience>
      <SiteFooter className="clair" />
    </>
  );
}
