/** L'interrupteur des langues, à part : les fournisseurs, lus par toutes les pages, n'emportent rien d'autre. */
export const TRANSLATED_LOCALES = ["en", "it", "es", "de"] as const;
export type TranslatedLocale = (typeof TRANSLATED_LOCALES)[number];

/** `NEXT_PUBLIC_REFUGES_LANGUES` (« en,de ») : une langue ouvre quand sa traduction est relue. */
export function openLanguages(value: string | undefined): TranslatedLocale[] {
  const asked = (value ?? "").split(",").map((part) => part.trim().toLowerCase());
  return TRANSLATED_LOCALES.filter((locale) => asked.includes(locale));
}
