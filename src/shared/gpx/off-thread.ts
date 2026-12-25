import { GpxError, type GpxErrorCode, parseGpx } from "./parse";
import type { ParsedGpx } from "./types";

/**
 * Au-dessus de cette taille, l'analyse part dans un worker : un fichier de 10 Mo fige la page une demi-seconde
 * sur un ordinateur, davantage sur un téléphone. En dessous, démarrer un worker coûterait plus que l'analyse.
 */
export const OFF_THREAD_FROM_BYTES = 200 * 1024;

export type GpxRequest = { id: number; text: string };
export type GpxAnswer = { id: number; ok: true; gpx: ParsedGpx } | { id: number; ok: false; code: GpxErrorCode | null };

/** Ce dont on se sert d'un `Worker` : de quoi le remplacer dans les tests. */
export type GpxWorker = {
  postMessage(data: GpxRequest): void;
  addEventListener(type: "message" | "error", listener: (event: { data?: unknown }) => void): void;
  terminate(): void;
};

/** Côté worker : lit le texte et répond le résultat, ou le code de l'erreur (nul si elle est inattendue). */
export function answer({ id, text }: GpxRequest): GpxAnswer {
  try {
    return { id, ok: true, gpx: parseGpx(text) };
  } catch (error) {
    return { id, ok: false, code: error instanceof GpxError ? error.code : null };
  }
}

let next = 0;

/**
 * Lit un GPX sans figer la page quand il est gros. Si aucun worker ne peut démarrer, ou s'il tombe,
 * la lecture se fait dans le fil principal : le résultat est le même, seule la page attend.
 */
export function readGpxOffThread(text: string, makeWorker: () => GpxWorker | null): Promise<ParsedGpx> {
  const here = () => new Promise<ParsedGpx>((resolve) => resolve(parseGpx(text)));
  if (text.length < OFF_THREAD_FROM_BYTES) return here();
  let worker: GpxWorker | null;
  try {
    worker = makeWorker();
  } catch {
    worker = null;
  }
  if (!worker) return here();
  const running = worker;
  const id = (next += 1);
  return new Promise<ParsedGpx>((resolve, reject) => {
    let done = false;
    const finish = () => {
      done = true;
      running.terminate();
    };
    running.addEventListener("message", ({ data }) => {
      const reply = data as GpxAnswer;
      if (done || reply?.id !== id) return;
      finish();
      if (reply.ok) resolve(reply.gpx);
      else reject(reply.code ? new GpxError(reply.code) : new Error("gpx-worker"));
    });
    running.addEventListener("error", () => {
      if (done) return;
      finish();
      here().then(resolve, reject);
    });
    running.postMessage({ id, text });
  });
}
