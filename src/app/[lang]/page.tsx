import type { Metadata, Viewport } from "next";
import { ContourArt } from "@/ui/composants/ContourArt";
import { HomeExperience } from "@/features/accueil/composants/HomeExperience";
import { KineticText } from "@/features/accueil/composants/KineticText";
import { JsonLd } from "@/shared/seo/JsonLd";
import { SiteFooter } from "@/ui/layout/SiteFooter";
import { Icon } from "@/ui/composants/Icon";
import { IntentLink } from "@/ui/composants/IntentLink";
import { bulletinAvailable, providers } from "@/shared/providers";
import { pageMetadata, websiteJsonLd } from "@/shared/seo/site";
import "@/features/accueil/accueil.css";

const DESCRIPTION = `Cherche un lieu dans les Alpes ou les Pyrénées, lis la météo et prépare ta sortie étape par étape. Prototype gratuit, ${providers.accounts.enabled ? "compte facultatif" : "sans compte"}.`;

export const metadata: Metadata = {
  ...pageMetadata({ path: "/fr", title: "AlpiSafe : carte des Alpes et préparation de sortie", description: DESCRIPTION }),
  title: { absolute: "AlpiSafe : carte des Alpes et préparation de sortie" },
};

export const viewport: Viewport = { themeColor: "#000000" };

type Action = { label: string; href: string };

/** Les catégories de l'accueil : seulement celles qui mènent quelque part sur cette installation. */
function actions(): Action[] {
  const weather = providers.weather.enabled;
  return [
    { label: "Préparer une sortie", href: "/fr/preparer" },
    { label: "Explorer la carte", href: "/fr/carte" },
    ...(weather ? [{ label: "Voir la météo", href: "/fr/meteo" }] : []),
    ...(weather && bulletinAvailable ? [{ label: "Lire le bulletin d’avalanche", href: "/fr/meteo/avalanche" }] : []),
    ...(providers.catalogue.enabled ? [{ label: "Trouver un refuge", href: "/fr/refuges" }] : []),
    { label: "Mes préparations", href: "/fr/sorties" },
  ];
}

/** L'accroche, posée sur la scène. */
function Hero() {
  return (
    <section className="hero etage" data-etage="" aria-labelledby="accroche">
      <div className="tourner" role="group" aria-label="Rotation du relief">
        <button type="button" data-tourner="-15" aria-label="Tourner le relief vers la gauche"><Icon name="rotateLeft" /></button>
        <button type="button" data-tourner="15" aria-label="Tourner le relief vers la droite"><Icon name="rotateRight" /></button>
      </div>
      {/* `hero-place` garde la hauteur quand `hero-titre` passe en position fixe, dans le ciel. */}
      <div className="hero-place">
        <div className="hero-titre">
          <KineticText id="accroche" lang="en" text="Mountains make no distinctions." />
          <p className="traduction revele">La montagne ne fait pas de distinction.</p>
        </div>
      </div>
    </section>
  );
}

/** Les catégories le long de la page : le point rouge descend la trace de l'une à l'autre. La première partage l'écran de l'accroche. */
function Categories() {
  return (
    <ul className="actions">
      {actions().map(({ label, href }, i) => (
        <li key={href} id={i === 1 ? "suite" : undefined} className="etage" data-etage="">
          <h2 className="revele" tabIndex={i === 1 ? -1 : undefined}>
            <IntentLink href={href} className={i ? "button" : "button button-primary"} data-tone={i ? undefined : "valide"}>{label}</IntentLink>
          </h2>
          {i === 0 && <a className="defile" href="#suite" data-defile="">Défile<span className="defile-fleche"><Icon name="arrowDown" size={28} /></span></a>}
        </li>
      ))}
    </ul>
  );
}

/** Dernière vue : la trace entière, et ce que la carte ne dit pas. */
function Limit() {
  return (
    <div className="etage fin" data-etage="">
      <p className="limite">Une carte ne dit pas si tu peux y aller. <IntentLink href="/fr/securite">Lire la page Sécurité</IntentLink></p>
    </div>
  );
}

export default function HomePage() {
  return (
    <>
      <JsonLd data={websiteJsonLd(DESCRIPTION)} />
      <HomeExperience backdrop={<ContourArt className="hero-art" />}>
        <Hero />
        <Categories />
        <Limit />
      </HomeExperience>
      <SiteFooter prefetch={false} />
    </>
  );
}
