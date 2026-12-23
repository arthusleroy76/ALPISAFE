import type { SavedOuting } from "@/domain/outing/saved";

export type Flush = { written: SavedOuting[]; failed: boolean };

/**
 * File d'écriture : une opération à la fois, toujours la dernière version, et rien pour une sortie supprimée.
 * Ce qui n'a pas pu être écrit reste en attente et repart au passage suivant.
 */
export function createSaver(put: (outing: SavedOuting) => Promise<unknown>, del: (id: string) => Promise<unknown>) {
  const latest = new Map<string, SavedOuting>();
  const gone = new Set<string>();
  let chain: Promise<unknown> = Promise.resolve();
  const queue = <T>(work: () => Promise<T>) => {
    const run = chain.then(work);
    chain = run.catch(() => {});
    return run;
  };

  return {
    stage(outing: SavedOuting) {
      if (!gone.has(outing.id)) latest.set(outing.id, outing);
    },
    pending: (id: string) => latest.get(id),
    flush: () => queue(async (): Promise<Flush> => {
      const written: SavedOuting[] = [];
      let failed = false;
      for (const id of [...latest.keys()]) {
        const outing = latest.get(id);
        if (!outing) continue;
        try {
          await put(outing);
        } catch (error) {
          console.warn("Enregistrement impossible", error);
          failed = true;
          continue;
        }
        written.push(outing);
        if (latest.get(id) === outing) latest.delete(id);
      }
      return { written, failed };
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
      });
    },
  };
}
