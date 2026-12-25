/** Massif d'une structure. Seuls les contours français de Météo-France sont permis aujourd'hui. */
import { MASSIFS } from "@/features/meteo-avalanches/avalanches/logique/bra";
import { massifAt, type MassifContour } from "@/features/meteo-avalanches/avalanches/logique/massif-at";

export function massifName(point: { lat: number; lng: number }, countries: string[], contours: MassifContour[]): string | null {
  if (!countries.includes("FR")) return null;
  const id = massifAt(contours, point);
  return MASSIFS.find((massif) => massif.id === id)?.name ?? null;
}
