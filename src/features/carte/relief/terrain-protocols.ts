import { addProtocol } from "maplibre-gl";
import type { TerrainAnswer, TerrainKind, TerrainRequest } from "@/features/carte/relief/terrain.worker";

let worker: Worker | null = null;
const registered = new Set<TerrainKind>();
const waiting = new Map<number, (png: ArrayBuffer | null) => void>();
let next = 0;

function terrainWorker() {
  if (worker) return worker;
  worker = new Worker(new URL("./terrain.worker.ts", import.meta.url), { type: "module", name: "relief-calcule" });
  worker.addEventListener("message", (event: MessageEvent<TerrainAnswer>) => {
    waiting.get(event.data.id)?.(event.data.png);
    waiting.delete(event.data.id);
  });
  return worker;
}

/**
 * Enregistre le protocole `aspect://` ou `slope://{z}/{x}/{y}` : chaque tuile est calculée dans un worker
 * (le même pour les deux) à partir de la tuile de relief au même emplacement, hors de la page.
 * Une tuile de relief absente donne une tuile vide : rien n'est inventé à sa place.
 */
export function registerTerrainProtocol(kind: TerrainKind, terrainTiles: string) {
  if (registered.has(kind) || typeof Worker === "undefined") return;
  registered.add(kind);
  addProtocol(kind, async (params, abort) => {
    const [z, x, y] = params.url.replace(`${kind}://`, "").split("/").map(Number);
    const url = terrainTiles.replace("{z}", String(z)).replace("{x}", String(x)).replace("{y}", String(y));
    const id = (next += 1);
    const png = await new Promise<ArrayBuffer | null>((resolve) => {
      waiting.set(id, resolve);
      abort.signal.addEventListener("abort", () => {
        waiting.delete(id);
        resolve(null);
      });
      terrainWorker().postMessage({ id, kind, url, z, y } satisfies TerrainRequest);
    });
    if (abort.signal.aborted) throw new DOMException("abandonnée", "AbortError");
    if (!png) throw new Error("calcul du relief indisponible");
    return { data: png };
  });
}
