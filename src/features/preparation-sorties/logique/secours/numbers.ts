/**
 * Numéros à composer selon les zones reconnues. France et Suisse : avis de l'expert montagne du 28/12/2026,
 * docs/audit/2026-12-28-avis-expert-dangers.md, section 4, et 2026-12-29-avis-expert-secours.md. Autres pays : liste déjà sourcée du programme à partager.
 */
import { RESCUE } from "@/features/programme/logique/secours";
import { UNKNOWN_ZONE } from "./area";

export type NumberRow = { country: string; text: string; numbers: string[]; sources: readonly string[] };
export type Numbers = { rows: NumberRow[]; unknown: boolean; deaf: boolean };

export const INTERIOR_URL = "https://www.masecurite.interieur.gouv.fr/fr/actualites/montagne-toute-securite";
export const SERVICE_PUBLIC_URL = "https://www.service-public.gouv.fr/particuliers/vosdroits/F33954";

const listed = (country: string) => {
  const found = RESCUE.find((item) => item.country === country)!;
  const { number, exception, sources } = found;
  return {
    country,
    text: exception ? `${number} (${exception.place} : ${exception.number})` : number,
    // Le 112 a déjà son lien en tête.
    numbers: (exception ? [number, exception.number] : [number]).filter((item) => item !== "112"),
    sources,
  };
};

const BY_ZONE: Record<string, NumberRow> = {
  france: { country: "France", text: "112 (le ministère de l’Intérieur cite aussi le 18)", numbers: ["18"], sources: [SERVICE_PUBLIC_URL, INTERIOR_URL] },
  suisse: { country: "Suisse", text: "1414 ; en Valais, 144", numbers: ["1414", "144"], sources: listed("Suisse").sources },
  italie: listed("Italie"),
  autriche: listed("Autriche"),
  andorre: listed("Andorre"),
  espagne: listed("Espagne"),
  // Zone déduite (`liechtenstein.ts`), sur un contour plus grossier que les autres : le doute est dit sur la ligne.
  liechtenstein: { ...listed("Liechtenstein"), text: "144 (repéré sur un contour approché : près d’une frontière, vérifie)" },
};

/** Le 112 en tête, partout : près d'une frontière, le seul voisin reconnu ne suffit pas. */
const EVERYWHERE: NumberRow = { country: "Partout", text: "112", numbers: ["112"], sources: [SERVICE_PUBLIC_URL] };

export function numbersFor(zones: readonly string[]): Numbers {
  const found = Object.entries(BY_ZONE).flatMap(([zone, row]) => (zones.includes(zone) ? [row] : []));
  return {
    rows: [EVERYWHERE, ...found],
    unknown: !found.length || zones.includes(UNKNOWN_ZONE),
    deaf: zones.includes("france"),
  };
}
