import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { de } from "@/shared/i18n/refuges/declarations/de";
import { en } from "@/shared/i18n/refuges/declarations/en";
import { es } from "@/shared/i18n/refuges/declarations/es";
import { fr, type DeclaredWords } from "@/shared/i18n/refuges/declarations/fr";
import { it } from "@/shared/i18n/refuges/declarations/it";
import type { RefugeLocale } from "@/shared/i18n/refuges/locales";
import { providers } from "@/shared/providers";
import { JsonLd } from "@/shared/seo/JsonLd";
import { breadcrumbJsonLd, pageMetadata, refugesAlternates } from "@/shared/seo/site";
import { CatalogueView } from "./CatalogueView";
import { WORDS } from "./words";
import "@/features/refuges/catalogue.css";

const DECLARED_WORDS: Record<RefugeLocale, DeclaredWords> = { fr, en, it, es, de };

const open = (locale: RefugeLocale) => providers.catalogue.enabled && (locale === "fr" || providers.catalogue.languages.includes(locale));

export function refugesMetadata(locale: RefugeLocale): Metadata {
  if (!open(locale)) return {};
  const { page } = WORDS[locale];
  return pageMetadata({ path: `/${locale}/refuges`, title: page.metaTitle, description: page.metaDescription, imageAlt: page.imageAlt, locale, languages: refugesAlternates() });
}

/** La page « Refuges & Abris », commune à toutes ses langues. */
export function RefugesPage({ locale }: { locale: RefugeLocale }) {
  if (!open(locale)) notFound();
  const words = WORDS[locale];
  const { page } = words;
  const others = providers.catalogue.languages;
  return (
    <>
      <JsonLd data={breadcrumbJsonLd([{ name: page.home, path: "/fr" }, { name: page.title, path: `/${locale}/refuges` }])} />
      <CatalogueView
        words={words}
        locale={locale}
        // Rien n'est passé, pas même la propriété, quand le réseau gardiens est éteint.
        {...(providers.guardians.enabled && { declaredWords: DECLARED_WORDS[locale] })}
        languages={others.length ? ["fr", ...others] : []}
        intro={
          <>
            <h1>{page.title}</h1>
            <p>{page.intro}</p>
            <p className="notice notice-warn">{words.notRescue}</p>
            <noscript><p className="notice notice-warn">{page.noScript}</p></noscript>
          </>
        }
      />
    </>
  );
}
