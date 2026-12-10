import { addProtocol } from "maplibre-gl";
import type { AspectAnswer, AspectRequest } from "@/workers/aspect.worker";

let registered = false;

/**
 * Enregistre le protocole `aspect://{z}/{x}/{y}` : chaque tuile est calculée dans un worker à partir de la
 * tuile de relief au même emplacement (une quarantaine de millisecondes par tuile, hors de la page).
 * Une tuile de relief absente donne une tuile vide : rien n'est inventé à sa place.
 */
export function registerAspectProtocol(terrainTiles: string) {
  if (registered || typeof Worker === "undefined") return;
  registered = true;
  const worker = new Worker(new URL("../workers/aspect.worker.ts", import.meta.url), { type: "module", name: "orientations" });
  const waiting = new Map<number, (png: ArrayBuffer | null) => void>();
  let next = 0;
  worker.addEventListener("message", (event: MessageEvent<AspectAnswer>) => {
    waiting.get(event.data.id)?.(event.data.png);
    waiting.delete(event.data.id);
  });
  addProtocol("aspect", async (params, abort) => {
    const [z, x, y] = params.url.replace("aspect://", "").split("/").map(Number);
    const url = terrainTiles.replace("{z}", String(z)).replace("{x}", String(x)).replace("{y}", String(y));
    const id = (next += 1);
    const png = await new Promise<ArrayBuffer | null>((resolve) => {
      waiting.set(id, resolve);
      abort.signal.addEventListener("abort", () => {
        waiting.delete(id);
        resolve(null);
      });
      worker.postMessage({ id, url, z, y } satisfies AspectRequest);
    });
    if (abort.signal.aborted) throw new DOMException("abandonnée", "AbortError");
    if (!png) throw new Error("orientation indisponible");
    return { data: png };
  });
}
