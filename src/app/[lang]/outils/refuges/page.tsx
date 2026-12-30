import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Fragment, type ReactNode } from "react";
import { JsonLd } from "@/shared/seo/JsonLd";
import { SiteFooter } from "@/ui/layout/SiteFooter";
import { TextPage } from "@/ui/layout/TextPage";
import { panelHref } from "@/features/carte/logique/panel-tab";
import { OFFICIAL_SOURCES } from "@/features/refuges/logique/catalogue/officiel";
import { HUTS_MAX } from "@/features/preparation-sorties/logique/sortie/huts";
import { HUT_COMMENTS_MAX } from "@/features/refuges/logique/comments";
import { CENTER_RADIUS_M, LIST_LIMIT, TRACK_MARGIN_M } from "@/features/refuges/logique/refuges";
import { hutListTexts } from "@/shared/i18n/fr-refuges-liste";
import { frExplorateur } from "@/shared/i18n/fr-explorateur";
import { frPages } from "@/shared/i18n/fr-pages-outils";
import { frOuverture } from "@/shared/i18n/fr-refuges-ouverture";
import { fr as frCatalogue } from "@/shared/i18n/refuges/fr";
import { providers } from "@/shared/providers";
import { breadcrumbJsonLd, pageMetadata } from "@/shared/seo/site";

const t = frPages.outilRefugesPage;

export const metadata: Metadata = pageMetadata({
  path: "/fr/outils/refuges",
  title: "Trouver un refuge pour une sortie en montagne",
  description: providers.catalogue.enabled ? t.description : t.sansCatalogue.description,
});

type Contenu = { lede: string; recherche: string; fait: readonly string[]; limitesTitle: string; limites: string[]; confidentialite: string[]; sources: ReactNode };

/** Refuges & Abris : ce que fait `/fr/refuges`. */
function catalogue(): Contenu {
  return {
    lede: t.lede,
    recherche: "/fr/refuges",
    fait: t.fait,
    limitesTitle: t.limitesTitle,
    limites: [frCatalogue.notRescue, ...t.limites, frCatalogue.booking.access],
    confidentialite: [t.confidentialiteRecherche, frCatalogue.page.positionNote, t.confidentialiteLiens],
    sources: (
      <>
        <li>
          {t.osmCredit} <a href="https://opendatacommons.org/licenses/odbl/1-0/" rel="noopener">ODbL 1.0</a>. {t.osmDate}
        </li>
        <li>
          {t.officialCredit}{" "}
          {Object.values(OFFICIAL_SOURCES).map((source, i) => (
            <Fragment key={source.attribution}>
              {i > 0 && " ; "}
              {source.attribution} (<a href={source.licenceUrl} rel="noopener">{source.licence}</a>)
            </Fragment>
          ))}.
        </li>
      </>
    ),
  };
}

/** Catalogue éteint : la recherche de refuges.info de l’ancienne carte. */
function refugesInfo(): Contenu {
  const s = t.sansCatalogue;
  const opens = providers.routes.osm.enabled;
  const fait = s.fait(CENTER_RADIUS_M / 1000, TRACK_MARGIN_M / 1000, LIST_LIMIT, HUT_COMMENTS_MAX, HUTS_MAX);
  if (opens) fait.push(frOuverture.faitOpening);
  return {
    lede: s.lede,
    recherche: `${panelHref("explorer")}&section=refuges`,
    fait,
    limitesTitle: s.limitesTitle,
    limites: [hutListTexts.lead, s.limitesEmpty, opens ? hutListTexts.missingWithOsm : hutListTexts.missing, s.limitesTexts, hutListTexts.access],
    confidentialite: [hutListTexts.sent, ...(opens ? [hutListTexts.sentOpening] : []), frExplorateur.privacy(providers.accounts.enabled).join(" ")],
    sources: (
      <>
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
      </>
    ),
  };
}

export default function OutilRefugesPage() {
  if (!providers.refuges.enabled) notFound();
  const c = providers.catalogue.enabled ? catalogue() : refugesInfo();
  return (
    <>
      <JsonLd data={breadcrumbJsonLd([{ name: "Accueil", path: "/fr" }, { name: "Outils", path: "/fr/outils" }, { name: "Trouver un refuge", path: "/fr/outils/refuges" }])} />
      <TextPage
        title={t.title}
        lede={c.lede}
        summary={[
          { id: "fait", label: t.faitTitle },
          { id: "limites", label: c.limitesTitle },
          { id: "confidentialite", label: t.confidentialiteTitle },
          { id: "sources", label: t.sourcesTitle },
        ]}
      >
        <p>
          <Link href={c.recherche} className="button button-primary">{t.cta}</Link>
        </p>
        <section aria-labelledby="fait">
          <h2 id="fait">{t.faitTitle}</h2>
          <ul>
            {c.fait.map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ul>
        </section>
        <section aria-labelledby="limites">
          <h2 id="limites">{c.limitesTitle}</h2>
          <ul>
            {c.limites.map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ul>
        </section>
        <section aria-labelledby="confidentialite">
          <h2 id="confidentialite">{t.confidentialiteTitle}</h2>
          <ul>
            {c.confidentialite.map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ul>
        </section>
        <section aria-labelledby="sources">
          <h2 id="sources">{t.sourcesTitle}</h2>
          <ul>
            {c.sources}
          </ul>
          <p className="liens">
            {!providers.catalogue.enabled && (
              <Link className="button button-quiet button-petit" href={c.recherche}>{t.sansCatalogue.carteLink}</Link>
            )}
            <Link className="button button-quiet button-petit" href="/fr/sources">{t.sourcesLink}</Link>
            <Link className="button button-quiet button-petit" href="/fr/securite">{t.securiteLink}</Link>
            <Link className="button button-quiet button-petit" href="/fr/outils/gpx">{t.gpxLink}</Link>
            {providers.weather.enabled && (
              <Link className="button button-quiet button-petit" href="/fr/outils/meteo-montagne">{t.meteoLink}</Link>
            )}
            <Link className="button button-quiet button-petit" href="/fr/outils/sac-et-checklist">{t.sacLink}</Link>
          </p>
        </section>
      </TextPage>
      <SiteFooter />
    </>
  );
}
