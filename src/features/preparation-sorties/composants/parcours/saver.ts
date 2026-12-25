import { mergeOutings } from "@/features/preparation-sorties/logique/sortie/merge";
import type { SavedOuting } from "@/features/preparation-sorties/logique/sortie/saved";

export type Flush = { written: SavedOuting[]; failed: boolean };

/**
 * File d'écriture : une opération à la fois, toujours la dernière version, et rien pour une sortie supprimée.
 * Ce qui n'a pas pu être écrit reste en attente et repart au passage suivant. La file retient aussi, par sortie, la
 * version lue ou écrite en dernier : la base de la fusion avec ce que d'autres écrans ont gardé.
 */
export function createSaver(
  write: (outing: SavedOuting, base: SavedOuting | null) => Promise<SavedOuting | null>,
  del: (id: string) => Promise<unknown>,
  read: (id: string) => Promise<SavedOuting | null>,
) {
  const latest = new Map<string, SavedOuting>();
  const bases = new Map<string, SavedOuting>();
  const gone = new Set<string>();
  let chain: Promise<unknown> = Promise.resolve();
  const queue = <T>(work: () => Promise<T>) => {
    const run = chain.then(work);
    chain = run.catch(() => {});
    return run;
  };
  const drop = (id: string) => {
    gone.add(id);
    latest.delete(id);
    bases.delete(id);
  };

  return {
    stage(outing: SavedOuting) {
      if (!gone.has(outing.id)) latest.set(outing.id, outing);
    },
    pending: (id: string) => latest.get(id),
    /** La version à montrer : celle en attente, sinon la dernière lue ou écrite. */
    view: (id: string) => latest.get(id) ?? bases.get(id),
    isGone: (id: string) => gone.has(id),
    flush: () => queue(async (): Promise<Flush> => {
      const written: SavedOuting[] = [];
      let failed = false;
      for (const id of [...latest.keys()]) {
        const outing = latest.get(id);
        if (!outing) continue;
        let kept: SavedOuting | null;
        try {
          kept = await write(outing, bases.get(id) ?? null);
        } catch (error) {
          console.warn("Enregistrement impossible", error);
          failed = true;
          continue;
        }
        if (!kept) {
          drop(id);
          continue;
        }
        written.push(kept);
        bases.set(id, kept);
        const newer = latest.get(id);
        if (newer === outing) latest.delete(id);
        // Saisie pendant l'écriture : elle repart de ce qui vient d'être écrit.
        else if (newer) latest.set(id, mergeOutings(outing, newer, kept, newer.savedAt));
      }
      return { written, failed };
    }),
    /** Relit la sortie gardée, sauf si une saisie attend son écriture. Disparue après avoir été lue : supprimée. */
    reload: (id: string) => queue(async () => {
      if (latest.has(id) || gone.has(id)) return;
      const found = await read(id);
      if (latest.has(id)) return;
      if (found) bases.set(id, found);
      else if (bases.has(id)) drop(id);
    }),
    remove(id: string) {
      const kept = latest.get(id);
      gone.add(id);
      latest.delete(id);
      return queue(async () => {
        try {
          await del(id);
        } catch (error) {
          gone.delete(id);
          if (kept) latest.set(id, kept);
          throw error;
        }
        bases.delete(id);
      });
    },
  };
}
