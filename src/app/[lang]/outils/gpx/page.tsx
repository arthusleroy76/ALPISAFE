import type { Metadata } from "next";
import Link from "next/link";
import { JsonLd } from "@/shared/seo/JsonLd";
import { SiteFooter } from "@/ui/layout/SiteFooter";
import { TextPage } from "@/ui/layout/TextPage";
import { frMeteoPoint } from "@/shared/i18n/fr-meteo-point";
import { frExplorateur } from "@/shared/i18n/fr-explorateur";
import { frPages } from "@/shared/i18n/fr-pages-outils";
import { providers } from "@/shared/providers";
import { breadcrumbJsonLd, pageMetadata } from "@/shared/seo/site";

const t = frPages.outilGpxPage;

export const metadata: Metadata = pageMetadata({
  path: "/fr/outils/gpx",
  title: "Lire une trace GPX en montagne",
  description: "Ce que lit l’import GPX d’AlpiSafe : profil d’altitude lié à la carte, distance et dénivelés, ce qui reste sur ton appareil, formats et limites.",
});

export default function OutilGpxPage() {
  const lecture = [
    ...t.lecture,
    ...(providers.terrain.enabled ? [t.lectureRelief] : []),
    ...(providers.catalogue.enabled ? [t.lectureHuts] : []),
    ...(providers.weather.enabled ? [t.lectureWeather] : []),
  ];
  const confidentialite = [
    ...frExplorateur.privacy(providers.accounts.enabled),
    ...t.confidentialite,
    ...(providers.refuges.enabled ? [t.confidentialiteRefuges] : []),
    ...(providers.weather.enabled ? [frMeteoPoint.sent] : []),
  ];
  return (
    <>
      <JsonLd data={breadcrumbJsonLd([{ name: "Accueil", path: "/fr" }, { name: "Outils", path: "/fr/outils" }, { name: "Lire une trace GPX", path: "/fr/outils/gpx" }])} />
      <TextPage
        title={t.title}
        lede={t.lede}
        summary={[{ id: "lecture", label: "Ce qu’il lit" }, { id: "confidentialite", label: "Ce qui part, ce qui reste" }, { id: "limites", label: "Formats et limites" }]}
      >
        <p>
          <Link href="/fr/preparer" prefetch={false} className="button button-primary">{t.cta}</Link>
        </p>
        <section aria-labelledby="lecture">
          <h2 id="lecture">{t.lectureTitle}</h2>
          <ul>
            {lecture.map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ul>
        </section>
        <section aria-labelledby="confidentialite">
          <h2 id="confidentialite">{t.confidentialiteTitle}</h2>
          <ul>
            {confidentialite.map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ul>
        </section>
        <section aria-labelledby="limites">
          <h2 id="limites">{t.limitesTitle}</h2>
          <ul>
            {t.limites.map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ul>
          <p className="liens">
            <Link className="button button-quiet button-petit" href="/fr/sources">{t.sourcesLink}</Link>
            <Link className="button button-quiet button-petit" href="/fr/securite">{t.securiteLink}</Link>
            <Link className="button button-quiet button-petit" href="/fr/climat/glaciers-suisses">{t.glaciersLink}</Link>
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
