import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { JsonLd } from "@/components/JsonLd";
import { SiteFooter } from "@/components/SiteFooter";
import { TextPage } from "@/components/TextPage";
import { panelHref } from "@/domain/map/panel-tab";
import { HUTS_MAX } from "@/domain/outing/huts";
import { CENTER_RADIUS_M, HUT_COMMENTS_MAX, LIST_LIMIT, TRACK_MARGIN_M } from "@/domain/refuges/refuges";
import { fr } from "@/i18n/fr";
import { frOuverture } from "@/i18n/fr-refuges-ouverture";
import { providers } from "@/providers";
import { breadcrumbJsonLd, pageMetadata } from "@/seo/site";

const t = fr.outilRefugesPage;

export const metadata: Metadata = pageMetadata({
  path: "/fr/outils/refuges",
  title: "Trouver un refuge pour une sortie en montagne",
  description: "Ce que l’onglet Explorer d’AlpiSafe lit déjà sur refuges.info : recherche, fiche de chaque refuge, ce qu’il ne dit pas, ce qui part de l’appareil.",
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
        eyebrow={t.eyebrow}
        title={t.title}
        lede={t.lede}
        summary={[
          { id: "fait", label: "Ce que fait l’onglet Explorer" },
          { id: "limites", label: "Ce que refuges.info ne dit pas" },
          { id: "confidentialite", label: "Ce qui part de ton appareil" },
          { id: "sources", label: "Sources et licences" },
        ]}
      >
        <p>
          <Link href={`${panelHref("explorer")}&section=refuges`} className="button button-primary">{t.cta}</Link>
        </p>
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
            <li>{fr.privacy} {fr.privacyMore}</li>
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
