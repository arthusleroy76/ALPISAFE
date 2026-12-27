/** Le fichier de copie des sorties : écrit et relu sur l'appareil, jamais envoyé. */
import { readSavedOuting, type SavedOuting } from "@/features/preparation-sorties/logique/sortie/saved";
import { localDay } from "@/features/preparation-sorties/logique/parcours/weather-slots";

const APP = "alpisafe";
const FORMAT = 1;
/** Une trace pèse au plus 10 Mo : la borne laisse plusieurs saisons et arrête un fichier qui figerait le téléphone. */
export const COPY_MAX_BYTES = 100 * 1024 * 1024;

export function writeCopy(outings: SavedOuting[], now: Date): { name: string; text: string } {
  return {
    name: `alpisafe-sorties-${localDay(now)}.json`,
    text: JSON.stringify({ app: APP, format: FORMAT, madeAt: now.toISOString(), outings }),
  };
}

export type CopyRead = { status: "ok"; outings: SavedOuting[]; unreadable: number } | { status: "trop-gros" | "abime" | "autre" };

/** Chaque sortie passe par la même lecture que le stockage. Un identifiant répété ne compte qu'une fois. */
export function readCopy(text: string, bytes = text.length): CopyRead {
  if (bytes > COPY_MAX_BYTES) return { status: "trop-gros" };
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch {
    return { status: "abime" };
  }
  const { app, format, outings } = (data ?? {}) as Record<string, unknown>;
  if (app !== APP || format !== FORMAT || !Array.isArray(outings)) return { status: "autre" };
  const found = new Map<string, SavedOuting>();
  let unreadable = 0;
  for (const raw of outings) {
    const outing = readSavedOuting(raw);
    if (!outing) unreadable += 1;
    else if (!found.has(outing.id)) found.set(outing.id, outing);
  }
  return { status: "ok", outings: [...found.values()], unreadable };
}
