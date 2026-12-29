/** Les bulletins AINEVA et du Val d'Aran dans la synthèse : demande pour le départ de la trace, puis lignes à montrer. */
import type { ItalyAran } from "@/features/meteo-avalanches/avalanches/composants/useAvalanche";
import { AINEVA_REGION_IDS, AINEVA_REGIONS } from "@/features/meteo-avalanches/avalanches/logique/aineva";
import { bulletinAt } from "@/features/meteo-avalanches/avalanches/logique/common";
import type { Coverage } from "@/features/meteo-avalanches/avalanches/logique/coverage";
import type { Point } from "@/features/meteo-avalanches/meteo/logique/forecast";
import { eawsEntry, type AvalancheEntry } from "./synthesis";

export type ItalyAranSource = ItalyAran;

/** Une région n'est demandée que si le départ de la trace est dans ses contours. */
export async function askItalyAran(at: Point, italyAran: ItalyAran, find: (at: Point) => Promise<Coverage | null>, enabled: { aineva: boolean; aran: boolean }) {
  let found: Coverage | null;
  try {
    found = await find(at);
  } catch (error) {
    console.warn("Contours d'AINEVA et du Val d'Aran non chargés", error);
    italyAran.setStart("contours");
    return;
  }
  const region = found?.source === "aineva" && enabled.aineva ? found.region : found?.source === "aran" && enabled.aran ? "aran" : null;
  italyAran.setStart(region);
  if (region) await italyAran(region === "aran" ? null : region).ask();
}

/**
 * Toute réponse lue qui couvre le départ est montrée, une fois par zone. « Sans bulletin » ne se dit que de la région
 * du départ : une autre région lue à part ne dit rien de cette trace.
 */
export function italyAranEntries(italyAran: ItalyAran, here: Point, now: number) {
  const entries: AvalancheEntry[] = [];
  const withoutBulletin: string[] = [];
  const unreachable: string[] = [];
  const seen = new Set<string>();
  const { start } = italyAran;
  if (start === "contours") unreachable.push("AINEVA et Val d’Aran (contours des zones non chargés)");
  // La région du départ d'abord : quand deux réponses portent la même zone, c'est son producteur qui est nommé.
  const regions = [...AINEVA_REGION_IDS, "aran" as const].sort((a, b) => Number(b === start) - Number(a === start));
  for (const region of regions) {
    const source = italyAran(region === "aran" ? null : region);
    const aran = region === "aran";
    const name = aran ? "Val d’Aran (Lauegi)" : `AINEVA, ${AINEVA_REGIONS[region].producer}`;
    if (source.step === "failed" && start === region) unreachable.push(name);
    if (!source.shown) continue;
    const found = bulletinAt(source.shown.bulletins, here);
    if (!found) {
      if (start === region) withoutBulletin.push(name);
      continue;
    }
    const zone = `${aran}|${found.regions.join(", ")}`;
    if (seen.has(zone)) continue;
    seen.add(zone);
    entries.push(eawsEntry(found, `${name}, CC BY 4.0`, Math.max(now, source.shown.receivedAt), aran ? "Europe/Madrid" : "Europe/Rome"));
  }
  return { entries, withoutBulletin, unreachable };
}
