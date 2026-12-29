import type { Metadata, MetadataRoute } from "next";
import { availableWeatherLayers } from "@/features/meteo-avalanches/meteo/logique/layer-state";
import { LOCALE_TAGS, type RefugeLocale, type TranslatedLocale } from "@/shared/i18n/refuges/locales";
import { providers, waterAvailable } from "@/shared/providers";

export type SiteConfig = { url: string; indexable: boolean };

/** Adresse publique : celle choisie, sinon le domaine de production donné par l'hébergeur, sinon le poste local. */
export function resolveSiteUrl(env: { NEXT_PUBLIC_SITE_URL?: string; VERCEL_PROJECT_PRODUCTION_URL?: string }): string {
  const hosted = env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${env.VERCEL_PROJECT_PRODUCTION_URL}` : "";
  return (env.NEXT_PUBLIC_SITE_URL || hosted || "http://localhost:3000").replace(/\/+$/, "");
}

/** L'indexation reste fermée tant qu'elle n'est pas explicitement autorisée (préversions, développement). */
export const siteConfig: SiteConfig = {
  url: resolveSiteUrl({
    NEXT_PUBLIC_SITE_URL: process.env.NEXT_PUBLIC_SITE_URL,
    VERCEL_PROJECT_PRODUCTION_URL: process.env.VERCEL_PROJECT_PRODUCTION_URL,
  }),
  indexable: process.env.NEXT_PUBLIC_ALLOW_INDEXING === "true",
};

export const SITE_NAME = "AlpiSafe";

/** Seules les pages publiques, utiles et réellement indexables : c'est la liste du sitemap. */
export const PUBLIC_PATHS = ["/fr", "/fr/carte", "/fr/preparer", "/fr/meteo", "/fr/meteo/avalanche", "/fr/meteo/retours", "/fr/meteo/webcams", "/fr/meteo/cartes", "/fr/refuges", "/fr/sources", "/fr/securite", "/fr/comment-c-est-fait", "/fr/climat/glaciers-suisses", "/fr/outils", "/fr/outils/gpx", "/fr/outils/meteo-montagne", "/fr/outils/refuges", "/fr/outils/sac-et-checklist", "/fr/outils/debits-et-glace", "/fr/outils/sites-de-montagne"] as const;
/** Chemins du sitemap qui n'existent que si la météo est branchée (`providers.weather.enabled`) : exclus sinon. */
const WEATHER_PATHS: readonly string[] = ["/fr/meteo", "/fr/meteo/avalanche", "/fr/meteo/retours", "/fr/meteo/webcams", "/fr/meteo/cartes", "/fr/outils/meteo-montagne"];
/** Demande aussi la clé des webcams, que seul le serveur connaît : `app/sitemap.ts` la dit. */
const WEBCAMS_PATH = "/fr/meteo/webcams";
/** Chemin du sitemap qui n'existe que si au moins une couche météo animée n'est pas coupée. */
const WEATHER_MAPS_PATH = "/fr/meteo/cartes";
/** Chemin du sitemap qui n'existe que si les refuges sont branchés (`providers.refuges.enabled`) : exclu sinon. */
const REFUGES_PATH = "/fr/outils/refuges";
/** Chemin du sitemap qui n'existe que si le catalogue est ouvert (`providers.catalogue.enabled`). */
const CATALOGUE_PATH = "/fr/refuges";
/** Chemin du sitemap qui n'existe que si Hub'Eau ou la météo est branché : exclu sinon. */
const CONDITIONS_PATH = "/fr/outils/debits-et-glace";

/** `hreflang` de Refuges & Abris : rien tant qu'aucune langue n'est ouverte en plus du français. */
export function refugesAlternates(languages: RefugeLocale[] = providers.catalogue.languages, config: SiteConfig = siteConfig) {
  const open = languages.filter((locale) => locale !== "fr");
  if (!open.length) return undefined;
  const entries = (["fr", ...open] as const).map((locale) => [locale, `${config.url}/${locale}/refuges`]);
  return { ...Object.fromEntries(entries), "x-default": `${config.url}${CATALOGUE_PATH}` } as Record<string, string>;
}

type Page = { path: string; title: string; description: string; locale?: RefugeLocale; imageAlt?: string; languages?: Record<string, string> };

export function pageMetadata(page: Page, config: SiteConfig = siteConfig): Metadata {
  const url = `${config.url}${page.path}`;
  // Déclarée explicitement : un objet `openGraph` de page remplace l'image héritée du segment de langue.
  const image = { url: `${config.url}/fr/opengraph-image`, width: 1200, height: 630, alt: page.imageAlt ?? "AlpiSafe : carte des Alpes" };
  return {
    title: page.title,
    description: page.description,
    alternates: { canonical: url, ...(page.languages && { languages: page.languages }) },
    openGraph: { type: "website", url, siteName: SITE_NAME, locale: LOCALE_TAGS[page.locale ?? "fr"].replace("-", "_"), title: page.title, description: page.description, images: [image] },
    twitter: { card: "summary_large_image", title: page.title, description: page.description, images: [image] },
    robots: { index: config.indexable, follow: config.indexable },
  };
}

export function sitemapFor(
  config: SiteConfig = siteConfig,
  weatherEnabled: boolean = providers.weather.enabled,
  refugesEnabled: boolean = providers.refuges.enabled,
  conditionsEnabled: boolean = waterAvailable || providers.weather.enabled,
  catalogueEnabled: boolean = providers.catalogue.enabled,
  languages: TranslatedLocale[] = providers.catalogue.languages,
  webcamsEnabled = false,
  weatherMapsEnabled: boolean = availableWeatherLayers(providers).length > 0,
): MetadataRoute.Sitemap {
  if (!config.indexable) return [];
  const paths = PUBLIC_PATHS.filter((path) => (!WEATHER_PATHS.includes(path) || weatherEnabled) && (path !== REFUGES_PATH || refugesEnabled) && (path !== CONDITIONS_PATH || conditionsEnabled) && (path !== CATALOGUE_PATH || catalogueEnabled) && (path !== WEBCAMS_PATH || webcamsEnabled) && (path !== WEATHER_MAPS_PATH || weatherMapsEnabled));
  const translated = catalogueEnabled ? languages.map((locale) => `/${locale}/refuges`) : [];
  return [...paths, ...translated].map((path) => ({ url: `${config.url}${path}` }));
}

export function robotsFor(config: SiteConfig = siteConfig): MetadataRoute.Robots {
  if (!config.indexable) return { rules: { userAgent: "*", disallow: "/" } };
  return { rules: { userAgent: "*", allow: "/", disallow: ["/fr/design", "/fr/compte", "/fr/suivi", "/fr/hors-ligne", "/fr/programme", "/fr/sorties"] }, sitemap: `${config.url}/sitemap.xml` };
}

export function breadcrumbJsonLd(items: Array<{ name: string; path: string }>, config: SiteConfig = siteConfig) {
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: items.map((item, i) => ({ "@type": "ListItem", position: i + 1, name: item.name, item: `${config.url}${item.path}` })),
  };
}

export function websiteJsonLd(description: string, config: SiteConfig = siteConfig) {
  return { "@context": "https://schema.org", "@type": "WebSite", name: SITE_NAME, url: `${config.url}/fr`, inLanguage: "fr", description };
}

export function jsonLdScript(data: unknown): string {
  return JSON.stringify(data).replace(/</g, "\\u003c");
}
