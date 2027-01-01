import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { JsonLd } from "@/shared/seo/JsonLd";
import { SiteFooter } from "@/ui/layout/SiteFooter";
import { TextPage } from "@/ui/layout/TextPage";
import { COMPARE_MODELS } from "@/features/meteo-avalanches/meteo/logique/compare";
import { availableWeatherLayers } from "@/features/meteo-avalanches/meteo/logique/layer-state";
import { WEATHER_LIMITS } from "@/features/meteo-avalanches/meteo/logique/layers";
import { frMeteoPoint } from "@/shared/i18n/fr-meteo-point";
import { fr } from "@/shared/i18n/fr";
import { frExplorateur } from "@/shared/i18n/fr-explorateur";
import { meteoTexts } from "@/shared/i18n/fr-meteo";
import { frPages } from "@/shared/i18n/fr-pages-outils";
import { providers } from "@/shared/providers";
import { breadcrumbJsonLd, pageMetadata } from "@/shared/seo/site";

const t = frPages.outilMeteoPage;

export const metadata: Metadata = pageMetadata({
  path: "/fr/outils/meteo-montagne",
  title: "Préparer la météo d’une sortie en montagne",
  description: "Ce que lit la météo d’AlpiSafe : prévision d’un point, comparaison de quatre modèles, météo aux heures de passage, ce qu’une prévision ne dit pas.",
});

export default function OutilMeteoPage() {
  if (!providers.weather.enabled) notFound();
  const fait = t.fait;
  const mapLayers = [...(providers.dwdWms.enabled ? [t.faitDwd] : []), ...(providers.rainviewer.enabled ? [t.faitRadar] : []), ...(providers.eumetview.enabled ? [t.faitClouds] : [])];
  const limites = [fr.weather.limits, ...(providers.rainviewer.enabled ? [WEATHER_LIMITS.observation] : []), ...(providers.eumetview.enabled ? [WEATHER_LIMITS.satellite] : [])];
  return (
    <>
      <JsonLd data={breadcrumbJsonLd([{ name: "Accueil", path: "/fr" }, { name: "Outils", path: "/fr/outils" }, { name: "Préparer la météo d’une sortie", path: "/fr/outils/meteo-montagne" }])} />
      <TextPage
        title={t.title}
        lede={t.lede}
        summary={[
          { id: "fait", label: t.faitTitle },
          { id: "comparer", label: "Comparer les modèles" },
          { id: "limites", label: "Ce qu’une prévision ne dit pas" },
          { id: "confidentialite", label: "Ce qui part de ton appareil" },
          { id: "sources", label: "Sources et licences" },
        ]}
      >
        <p>
          <Link href="/fr/meteo" className="button button-primary">{t.cta}</Link>
        </p>
        <section aria-labelledby="fait">
          <h2 id="fait">{t.faitTitle}</h2>
          <ul>
            {fait.map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ul>
          {availableWeatherLayers(providers).length > 0 && (
            <>
              <p>{t.coucheIntro} <Link href={meteoTexts.pages.cartes.path}>{t.coucheLink}</Link></p>
              <ul>
                {mapLayers.map((item) => (
                  <li key={item}>{item}</li>
                ))}
              </ul>
            </>
          )}
        </section>
        <section aria-labelledby="comparer">
          <h2 id="comparer">{t.comparerTitle}</h2>
          <ul>
            {t.comparer.map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ul>
          <div className="table-scroll" tabIndex={0} aria-label="Tableau, défilement horizontal">
            <table>
              <thead>
                <tr>
                  <th scope="col">{t.modeleHeader}</th>
                  <th scope="col">{t.producteurHeader}</th>
                  <th scope="col">{t.mailleHeader}</th>
                </tr>
              </thead>
              <tbody>
                {COMPARE_MODELS.map((model) => (
                  <tr key={model.id}>
                    <th scope="row">{model.name}</th>
                    <td>{model.producer}</td>
                    <td>{model.mesh}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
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
            <li>{frMeteoPoint.sent}</li>
            <li>{frExplorateur.privacy(providers.accounts.enabled).join(" ")}</li>
          </ul>
        </section>
        <section aria-labelledby="sources">
          <h2 id="sources">{t.sourcesTitle}</h2>
          <ul>
            <li>Open-Meteo (Suisse), CC BY 4.0 : prévision du point et comparaison des modèles.</li>
            {providers.dwdWms.enabled && <li>Deutscher Wetterdienst (DWD), CC BY 4.0 : cartes animées de pluie, de neige, de vent et de température.</li>}
            {providers.rainviewer.enabled && <li>RainViewer : radar des précipitations.</li>}
            {providers.eumetview.enabled && <li>EUMETSAT (Meteosat), CC BY 4.0 : images satellite des nuages.</li>}
          </ul>
          <p className="liens">
            <Link className="button button-quiet button-petit" href="/fr/meteo">{t.carteLink}</Link>
            <Link className="button button-quiet button-petit" href="/fr/sources">{t.sourcesLink}</Link>
            <Link className="button button-quiet button-petit" href="/fr/securite">{t.securiteLink}</Link>
            <Link className="button button-quiet button-petit" href="/fr/outils/gpx">{t.gpxLink}</Link>
            {providers.refuges.enabled && (
              <Link className="button button-quiet button-petit" href="/fr/outils/refuges">{t.refugesLink}</Link>
            )}
            <Link className="button button-quiet button-petit" href="/fr/outils/sac-et-checklist">{t.sacLink}</Link>
          </p>
        </section>
      </TextPage>
      <SiteFooter />
    </>
  );
}
