import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { JsonLd } from "@/shared/seo/JsonLd";
import { SiteFooter } from "@/ui/layout/SiteFooter";
import { TextPage } from "@/ui/layout/TextPage";
import { MASSIFS } from "@/features/massifs/massifs";
import { massifBySlug, massifCoverage, massifMapHref, massifPagePath, type Bulletin } from "@/features/massifs/page";
import { braConfigured } from "@/features/meteo-avalanches/avalanches/donnees/bra-server";
import { ainevaAvailable, euregioAvailable, bulletinAvailable, providers } from "@/shared/providers";
import { breadcrumbJsonLd, pageMetadata } from "@/shared/seo/site";

/**
 * La page entière est statique : pour une adresse inconnue, la première demande attend le rendu complet,
 * et `notFound()` répond un vrai 404 au lieu d'une page vide en 200.
 */
export const ensureStatic = "navigation";
export function generateStaticParams() {
  return MASSIFS.map((massif) => ({ slug: massif.slug }));
}

export async function generateMetadata({ params }: PageProps<"/[lang]/massifs/[slug]">): Promise<Metadata> {
  const massif = massifBySlug((await params).slug);
  if (!massif) return {};
  return {
    ...pageMetadata({
      path: massifPagePath(massif),
      title: `${massif.name} : carte et bulletins d’avalanche officiels`,
      description: `${massif.name} (${massif.countries}) : ouvrir la carte AlpiSafe sur le massif, ce qu’elle y montre, et où lire le bulletin d’avalanche officiel.`,
    }),
    // Page mince pour l'instant : jamais indexée, même quand le site le sera.
    robots: { index: false, follow: false },
  };
}

function bulletinText(bulletin: Bulletin) {
  if (bulletin.service === "Météo-France") return { label: "Bulletin de Météo-France (BERA), par massif", where: bulletin.inApp ? "aussi lisible sur la page Avalanche d’AlpiSafe : tu choisis le massif de Météo-France." : null };
  if (bulletin.service === "SLF") return { label: "Bulletin du SLF, Suisse", where: bulletin.inApp ? "aussi lisible sur la page Avalanche d’AlpiSafe : la zone du point choisi est cherchée sur ton appareil." : null };
  const label = `Liste des services officiels (EAWS), pour ${bulletin.countries.join(" et ")}`;
  if (bulletin.inApp) return { label, where: "les bulletins des Alpes italiennes se lisent aussi sur la page Avalanche d’AlpiSafe : la région du point choisi est cherchée sur ton appareil." };
  return { label, where: "AlpiSafe n’affiche pas ces bulletins. Choisis sur la liste le service de la région où tu vas." };
}

export default async function MassifPage({ params }: PageProps<"/[lang]/massifs/[slug]">) {
  const massif = massifBySlug((await params).slug);
  if (!massif) notFound();
  const coverage = massifCoverage(massif, { ign: providers.ign.enabled, slopes: providers.slopes.enabled, braAvailable: braConfigured, slfAvailable: bulletinAvailable, italyAvailable: ainevaAvailable && euregioAvailable });
  return (
    <>
      <JsonLd data={breadcrumbJsonLd([{ name: "Accueil", path: "/fr" }, { name: "Massifs", path: "/fr/massifs" }, { name: massif.name, path: massifPagePath(massif) }])} />
      <TextPage
        context={massif.countries}
        title={massif.name}
        lede="La carte s’ouvre sur un point de vue approximatif : il ne délimite pas le massif."
        summary={[{ id: "carte", label: "La carte" }, { id: "bulletins", label: "Bulletins d’avalanche" }]}
      >
        <section aria-labelledby="carte">
          <h2 id="carte">La carte</h2>
          <p><Link className="button button-primary" data-tone="normal" href={massifMapHref(massif)}>Ouvrir la carte sur ce massif</Link></p>
          <ul>
            <li>{coverage.ign ? "Fond Topo Alpes (OpenStreetMap), ou Plan IGN côté français si tu l’avais choisi." : "Fond Topo Alpes (OpenStreetMap) : le Plan IGN ne couvre que la France."}</li>
            <li>Une recherche de lieu : un col, un sommet, un refuge.</li>
            <li>Depuis le lieu trouvé, tu passes à la préparation d’une sortie.</li>
          </ul>
          {providers.weather.enabled && <p>La météo et l’avalanche se lisent à part : <Link href="/fr/meteo">Météo</Link> et <Link href="/fr/meteo/avalanche">Avalanche</Link>.</p>}
        </section>
        <section aria-labelledby="bulletins">
          <h2 id="bulletins">Bulletins d’avalanche</h2>
          <p>Le bulletin officiel fait foi. Un massif à cheval sur plusieurs pays relève de plusieurs services : lis celui du versant où tu vas.</p>
          <ul>
            {coverage.bulletins.map((bulletin) => {
              const text = bulletinText(bulletin);
              return (
                <li key={bulletin.countries.join()}>
                  <a href={bulletin.href} target="_blank" rel="noopener">{text.label}</a>
                  {text.where && <> : {text.where}</>}
                </li>
              );
            })}
          </ul>
          <p className="hint">Liens vérifiés le 10 décembre 2026.</p>
        </section>
      </TextPage>
      <SiteFooter />
    </>
  );
}
