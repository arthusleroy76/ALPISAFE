import { MASSIFS, type Massif } from "@/features/massifs/massifs";
import { OFFICIAL_BRA } from "@/features/meteo-avalanches/avalanches/logique/bra";
import { EAWS_MEMBERS } from "@/features/meteo-avalanches/avalanches/logique/coverage";
import { OFFICIAL_BULLETIN } from "@/features/meteo-avalanches/avalanches/logique/slf";

/**
 * Liste des services d'avalanche membres de l'EAWS, avec l'adresse du bulletin de chacun, par pays et région.
 * Lue le 10 décembre 2026. AlpiSafe ne dit pas lequel couvre quel versant : la personne choisit sur cette liste.
 */
export { EAWS_MEMBERS };

export type Bulletin = { countries: string[]; service: "Météo-France" | "SLF" | null; href: string; inApp: boolean };
export type Coverage = { ign: boolean; slopes: boolean; bulletins: Bulletin[] };
export type Available = { ign: boolean; slopes: boolean; braAvailable: boolean; slfAvailable: boolean; italyAvailable: boolean };

export const massifBySlug = (slug: string): Massif | null => MASSIFS.find((m) => m.slug === slug) ?? null;
export const massifMapHref = (massif: Massif) => `/fr/carte?massif=${massif.slug}`;
export const massifPagePath = (massif: Massif) => `/fr/massifs/${massif.slug}`;

/**
 * Ce qu'AlpiSafe sait montrer autour du point de vue d'un massif, d'après ses pays et les services branchés.
 * Rien n'est déduit du terrain : un massif à cheval sur deux pays reçoit les deux bulletins.
 */
export function massifCoverage(massif: Massif, available: Available): Coverage {
  const countries = massif.countries.split(", ");
  const france = countries.includes("France");
  const bulletins: Bulletin[] = [];
  const others = countries.filter((c) => c !== "France" && c !== "Suisse");
  if (france) bulletins.push({ countries: ["France"], service: "Météo-France", href: OFFICIAL_BRA, inApp: available.braAvailable });
  // L'Italie à part : ses Alpes ont toutes un bulletin lu dans AlpiSafe (AINEVA, Euregio), les autres pays non.
  const elsewhere = others.filter((c) => c !== "Italie");
  if (elsewhere.length > 0) bulletins.push({ countries: elsewhere, service: null, href: EAWS_MEMBERS, inApp: false });
  if (others.includes("Italie")) bulletins.push({ countries: ["Italie"], service: null, href: EAWS_MEMBERS, inApp: available.italyAvailable });
  if (countries.includes("Suisse")) bulletins.push({ countries: ["Suisse"], service: "SLF", href: OFFICIAL_BULLETIN, inApp: available.slfAvailable });
  return { ign: france && available.ign, slopes: france && available.slopes, bulletins };
}
