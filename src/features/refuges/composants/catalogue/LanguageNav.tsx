import { LOCALE_NAMES, type RefugeLocale } from "@/shared/i18n/refuges/locales";

/** Des liens ordinaires : chaque langue a sa propre page. La fiche ouverte suit. */
export function LanguageNav({ label, locales, current, fiche }: { label: string; locales: RefugeLocale[]; current: RefugeLocale; fiche: string | null }) {
  const query = fiche ? `?fiche=${encodeURIComponent(fiche)}` : "";
  return (
    <nav aria-label={label} className="catalogue-languages">
      {locales.map((locale) => (
        <a key={locale} href={`/${locale}/refuges${query}`} lang={locale} hrefLang={locale} aria-current={locale === current ? "page" : undefined}>
          {LOCALE_NAMES[locale]}
        </a>
      ))}
    </nav>
  );
}
