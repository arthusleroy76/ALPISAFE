import type { GpxWorker } from "@/shared/gpx/off-thread";

/** Le worker qui lit les gros GPX ; nul là où les workers manquent (la lecture se fait alors dans la page). */
export function makeGpxWorker(): GpxWorker | null {
  if (typeof Worker === "undefined") return null;
  return new Worker(new URL("./gpx.worker.ts", import.meta.url), { type: "module", name: "gpx" }) as unknown as GpxWorker;
}
