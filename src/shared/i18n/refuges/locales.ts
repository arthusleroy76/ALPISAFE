/** Langues de Refuges & Abris. */
import { TRANSLATED_LOCALES } from "./switch";

export { openLanguages, TRANSLATED_LOCALES, type TranslatedLocale } from "./switch";

export const REFUGE_LOCALES = ["fr", ...TRANSLATED_LOCALES] as const;
export type RefugeLocale = (typeof REFUGE_LOCALES)[number];

export const LOCALE_NAMES: Record<RefugeLocale, string> = { fr: "Français", en: "English", it: "Italiano", es: "Español", de: "Deutsch" };

/** Pour les dates, les nombres et les listes. */
export const LOCALE_TAGS: Record<RefugeLocale, string> = { fr: "fr-FR", en: "en-GB", it: "it-IT", es: "es-ES", de: "de-DE" };
