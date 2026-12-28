import Link from "next/link";
import { notFound } from "next/navigation";
import type { ReactNode } from "react";
import type { TranslatedLocale } from "@/shared/i18n/refuges/locales";
import { providers } from "@/shared/providers";
import { ThemeToggle } from "@/ui/composants/ThemeToggle";
import { RootDocument } from "@/ui/layout/RootDocument";
import { WORDS } from "./words";

/**
 * Mise en page des pages traduites. Ni onglets (ils mènent à des pages françaises), ni alertes de suivi,
 * ni service worker, dont les textes sont français.
 */
export function TranslatedLayout({ locale, children }: { locale: TranslatedLocale; children: ReactNode }) {
  if (!providers.catalogue.languages.includes(locale)) notFound();
  const { frame } = WORDS[locale];
  return (
    <RootDocument lang={locale} skip={frame.skip}>
      <header className="site-header site-header-translated">
        <Link href="/fr" prefetch={false} hrefLang="fr" className="wordmark">AlpiSafe</Link>
        <nav aria-label={frame.restInFrench} className="nav-info">
          <Link href="/fr" prefetch={false} hrefLang="fr">{frame.restInFrench}</Link>
        </nav>
        <ThemeToggle labels={{ ...frame.theme, change: frame.changeTheme }} />
      </header>
      <main id="contenu" tabIndex={-1}>{children}</main>
    </RootDocument>
  );
}
