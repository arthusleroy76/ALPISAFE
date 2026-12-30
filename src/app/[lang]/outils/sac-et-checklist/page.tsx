import type { Metadata } from "next";
import Link from "next/link";
import { JsonLd } from "@/shared/seo/JsonLd";
import { SiteFooter } from "@/ui/layout/SiteFooter";
import { TextPage } from "@/ui/layout/TextPage";
import { ITEMS_MAX, MODELS_MAX, publishedListsFor } from "@/features/preparation-sorties/logique/sortie/checklist";
import { COUNT_MAX, GRAMS_MAX, LINES_MAX } from "@/features/preparation-sorties/logique/sortie/pack";
import { GEAR_MAX } from "@/features/preparation-sorties/logique/sortie/gear";
import { PIECES } from "@/features/preparation-sorties/logique/sortie/party-check";
import { REMINDER_ACTIVITIES } from "@/features/preparation-sorties/logique/sortie/reminder";
import { frAtelier } from "@/shared/i18n/fr-atelier";
import { frPages } from "@/shared/i18n/fr-pages-outils";
import { providers } from "@/shared/providers";
import { breadcrumbJsonLd, pageMetadata } from "@/shared/seo/site";

const t = frPages.outilSacPage;

export const metadata: Metadata = pageMetadata({
  path: "/fr/outils/sac-et-checklist",
  title: "Préparer son sac et sa checklist de montagne",
  description: "Cocher son matériel, peser son sac et noter DVA, pelle et sonde par personne, sans trace. Ce qu’AlpiSafe fait, sans liste imposée.",
});

/** « A, B et C » : jamais une simple virgule avant le dernier élément. */
const listLabel = (labels: readonly string[]) =>
  labels.length > 1 ? `${labels.slice(0, -1).join(", ")} et ${labels[labels.length - 1]}` : labels[0];

export default function OutilSacPage() {
  const sac = [...t.sac(COUNT_MAX, GRAMS_MAX, LINES_MAX, GEAR_MAX), frAtelier.pack.gear];
  const checklist = [...t.checklist(ITEMS_MAX, MODELS_MAX, REMINDER_ACTIVITIES.map((activity) => activity.label.toLocaleLowerCase("fr")).join(", ")), frAtelier.checklist.models];
  const published = publishedListsFor("");
  const avalanche = [t.avalanche(listLabel(PIECES.map((piece) => piece.label.charAt(0).toLowerCase() + piece.label.slice(1)))), frAtelier.party.declaration, frAtelier.party.sheetNote, t.avalancheSheet];
  const limites = [frAtelier.pack.unknown, frAtelier.checklist.unknown, t.limitesNoList];
  return (
    <>
      <JsonLd
        data={breadcrumbJsonLd([{ name: "Accueil", path: "/fr" }, { name: "Outils", path: "/fr/outils" }, { name: "Préparer son sac et sa checklist", path: "/fr/outils/sac-et-checklist" }])}
      />
      <TextPage
        title={t.title}
        lede={t.lede}
        summary={[
          { id: "sac", label: t.sacTitle },
          { id: "checklist", label: t.checklistTitle },
          { id: "avalanche", label: t.avalancheTitle },
          { id: "limites", label: t.limitesTitle },
          { id: "confidentialite", label: t.confidentialiteTitle },
          { id: "sources", label: t.sourcesTitle },
        ]}
      >
        <p>
          <Link href="/fr/preparer" className="button button-primary" data-tone="valide">{t.cta}</Link>
        </p>
        <p>{t.ou}</p>
        <section aria-labelledby="sac">
          <h2 id="sac">{t.sacTitle}</h2>
          <ul>
            {sac.map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ul>
        </section>
        <section aria-labelledby="checklist">
          <h2 id="checklist">{t.checklistTitle}</h2>
          <ul>
            {checklist.map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ul>
          <p>{frAtelier.checklist.published}</p>
          <ul>
            {published.map((list) => (
              <li key={list.url}>
                <a href={list.url} rel="noopener">{list.publisher} : {list.title} ({list.dated})</a>
              </li>
            ))}
          </ul>
        </section>
        <section aria-labelledby="avalanche">
          <h2 id="avalanche">{t.avalancheTitle}</h2>
          <ul>
            {avalanche.map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ul>
          <p><Link className="button button-quiet button-petit" href="/fr/hors-ligne">{t.horsLigneLink}</Link></p>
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
            <li>{t.confidentialiteNothing}</li>
            <li>{t.confidentialiteShare}</li>
            <li>{t.confidentialiteCleanup}</li>
          </ul>
        </section>
        <section aria-labelledby="sources">
          <h2 id="sources">{t.sourcesTitle}</h2>
          <ul>
            <li>{t.sources}</li>
          </ul>
          <p className="liens">
            <Link className="button button-quiet button-petit" href="/fr/sources">{t.sourcesLink}</Link>
            <Link className="button button-quiet button-petit" href="/fr/securite">{t.securiteLink}</Link>
            <Link className="button button-quiet button-petit" href="/fr/outils/gpx">{t.gpxLink}</Link>
            {providers.weather.enabled && (
              <Link className="button button-quiet button-petit" href="/fr/outils/meteo-montagne">{t.meteoLink}</Link>
            )}
            {providers.refuges.enabled && (
              <Link className="button button-quiet button-petit" href="/fr/outils/refuges">{t.refugesLink}</Link>
            )}
          </p>
        </section>
      </TextPage>
      <SiteFooter />
    </>
  );
}
