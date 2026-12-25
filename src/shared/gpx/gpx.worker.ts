/// <reference lib="webworker" />
import { answer, type GpxRequest } from "@/shared/gpx/off-thread";

/** Lit les gros fichiers GPX à l'écart de la page. */
self.addEventListener("message", (event: MessageEvent<GpxRequest>) => {
  self.postMessage(answer(event.data));
});
