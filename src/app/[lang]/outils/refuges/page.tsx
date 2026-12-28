import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { JsonLd } from "@/shared/seo/JsonLd";
import { SiteFooter } from "@/ui/layout/SiteFooter";
import { TextPage } from "@/ui/layout/TextPage";
import { panelHref } from "@/features/carte/logique/panel-tab";
import { HUTS_MAX } from "@/features/preparation-sorties/logique/sortie/huts";
import { HUT_COMMENTS_MAX } from "@/features/refuges/logique/comments";
import { CENTER_RADIUS_M, LIST_LIMIT, TRACK_MARGIN_M } from "@/features/refuges/logique/refuges";
import { fr } from "@/shared/i18n/fr";
import { frExplorateur } from "@/shared/i18n/fr-explorateur";
import { frPages } from "@/shared/i18n/fr-pages-outils";
import { frOuverture } from "@/shared/i18n/fr-refuges-ouverture";
import { providers } from "@/shared/providers";
import { breadcrumbJsonLd, pageMetadata } from "@/shared/seo/site";

const t = frPages.outilRefugesPage;

export const metadata: Metadata = pageMetadata({
  path: "/fr/outils/refuges",
  title: "Trouver un refuge pour une sortie en montagne",
  description: "La recherche de refuges d’AlpiSafe avec refuges.info : fiche de chaque refuge, ce que refuges.info ne dit pas, ce qui part de l’appareil.",
});

export default function OutilRefugesPage() {
  if (!providers.refuges.enabled) notFound();
  const opens = providers.routes.osm.enabled;
  const fait = t.fait(CENTER_RADIUS_M / 1000, TRACK_MARGIN_M / 1000, LIST_LIMIT, HUT_COMMENTS_MAX, HUTS_MAX);
  if (opens) fait.push(frOuverture.faitOpening);
  const limites = [fr.refuges.lead, t.limitesEmpty, opens ? fr.refuges.missingWithOsm : fr.refuges.missing, t.limitesTexts, fr.refuges.access];
  return (
    <>
      <JsonLd data={breadcrumbJsonLd([{ name: "Accueil", path: "/fr" }, { name: "Outils", path: "/fr/outils" }, { name: "Trouver un refuge", path: "/fr/outils/refuges" }])} />
      <TextPage
        title={t.title}
        lede={t.lede}
        summary={[
          { id: "fait", label: t.faitTitle },
          { id: "limites", label: t.limitesTitle },
          { id: "confidentialite", label: t.confidentialiteTitle },
          { id: "sources", label: t.sourcesTitle },
        ]}
      >
        <p>
          <Link href={`${panelHref("explorer")}&section=refuges`} className="button button-primary">{t.cta}</Link>
        </p>
        {providers.catalogue.enabled && (
          <p>
            <Link href="/fr/refuges">{t.catalogueLink}</Link>
          </p>
        )}
        <section aria-labelledby="fait">
          <h2 id="fait">{t.faitTitle}</h2>
          <ul>
            {fait.map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ul>
        </section>
        <section aria-labelledby="limites">
          <h2 id="limites">{t.limitesTitle}</h2>
          <ul>
            {limites.map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ul>
        </section>
        <section aria-labelledby="confidentialite">
          <h2 id="confidentialite">{t.confidentialiteTitle}</h2>
          <ul>
            <li>{fr.refuges.sent}</li>
            {opens && <li>{fr.refuges.sentOpening}</li>}
            <li>{frExplorateur.privacy} {frExplorateur.privacyMore}</li>
          </ul>
        </section>
        <section aria-labelledby="sources">
          <h2 id="sources">{t.sourcesTitle}</h2>
          <ul>
            <li>
              © Les contributeurs de Refuges.info,{" "}
              <a href="https://www.refuges.info/wiki/licence" rel="noopener">licence CC BY-SA 2.0</a>
              {" "}; service bénévole, sans garantie.
            </li>
            {opens && (
              <li>
                {frOuverture.opening.credit} <a href="https://opendatacommons.org/licenses/odbl/1-0/" rel="noopener">ODbL</a> ; instances publiques d’Overpass, sans garantie.
              </li>
            )}
          </ul>
          <p>
            <Link href={`${panelHref("explorer")}&section=refuges`}>{t.carteLink}</Link>
            {" · "}
            <Link href="/fr/sources">{t.sourcesLink}</Link>
            {" · "}
            <Link href="/fr/securite">{t.securiteLink}</Link>
            {" · "}
            <Link href="/fr/outils/gpx">{t.gpxLink}</Link>
            {providers.weather.enabled && (
              <>
                {" · "}
                <Link href="/fr/outils/meteo-montagne">{t.meteoLink}</Link>
              </>
            )}
            {" · "}
            <Link href="/fr/outils/sac-et-checklist">{t.sacLink}</Link>
          </p>
        </section>
      </TextPage>
      <SiteFooter />
    </>
  );
}
