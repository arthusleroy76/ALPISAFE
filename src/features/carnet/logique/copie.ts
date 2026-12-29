/** Le fichier de copie des sorties : écrit et relu sur l'appareil, jamais envoyé. */
import { withoutPrivate } from "@/features/preparation-sorties/logique/sortie/on-device";
import { readSavedOuting, type SavedOuting } from "@/features/preparation-sorties/logique/sortie/saved";
import { localDay } from "@/features/preparation-sorties/logique/parcours/weather-slots";

const APP = "alpisafe";
const FORMAT = 1;
/** Une trace pèse au plus 10 Mo : la borne laisse plusieurs saisons et arrête un fichier qui figerait le téléphone. */
export const COPY_MAX_BYTES = 100 * 1024 * 1024;

/** Ni le proche à prévenir ni les réponses sur le groupe ne partent dans une copie. `tooBig` : le fichier se télécharge, mais dépasse ce que la reprise accepte. `given` : préparation donnée à quelqu'un. */
export function writeCopy(outings: SavedOuting[], now: Date, max = COPY_MAX_BYTES, given = false): { name: string; text: string; tooBig: boolean } {
  const text = JSON.stringify({ app: APP, format: FORMAT, madeAt: now.toISOString(), ...(given && { given }), outings: outings.map(withoutPrivate) });
  return { name: `alpisafe-sorties-${localDay(now)}.json`, text, tooBig: new Blob([text]).size > max };
}

const isMoment = (value: unknown): value is string => typeof value === "string" && !Number.isNaN(Date.parse(value));

export type CopyRead = { status: "ok"; outings: SavedOuting[]; unreadable: number; given?: true } | { status: "trop-gros" | "abime" | "autre" };

/** Chaque sortie passe par la même lecture que le stockage. Un identifiant répété ne compte qu'une fois. */
export function readCopy(text: string, bytes = text.length, now = new Date()): CopyRead {
  if (bytes > COPY_MAX_BYTES) return { status: "trop-gros" };
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch {
    return { status: "abime" };
  }
  const { app, format, madeAt, outings, given } = (data ?? {}) as Record<string, unknown>;
  if (app !== APP || format !== FORMAT || !Array.isArray(outings)) return { status: "autre" };
  // Une heure d'enregistrement illisible ferait planter les listes qui l'affichent.
  const fallback = isMoment(madeAt) ? madeAt : now.toISOString();
  const found = new Map<string, SavedOuting>();
  let unreadable = 0;
  for (const raw of outings) {
    const outing = readSavedOuting(raw);
    if (!outing) unreadable += 1;
    else if (!found.has(outing.id)) found.set(outing.id, isMoment(outing.savedAt) ? outing : { ...outing, savedAt: fallback });
  }
  return { status: "ok", outings: [...found.values()], unreadable, ...(given === true && { given }) };
}
