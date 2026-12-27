import { de } from "@/shared/i18n/refuges/de";
import { en } from "@/shared/i18n/refuges/en";
import { es } from "@/shared/i18n/refuges/es";
import { fr, type RefugesWords } from "@/shared/i18n/refuges/fr";
import { it } from "@/shared/i18n/refuges/it";
import type { RefugeLocale } from "@/shared/i18n/refuges/locales";

/** Lu par le serveur seulement : un composant client qui l'importerait embarquerait les cinq langues. */
export const WORDS: Record<RefugeLocale, RefugesWords> = { fr, en, it, es, de };
