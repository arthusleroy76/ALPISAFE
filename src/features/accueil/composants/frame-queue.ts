/** Regroupe le travail par image : chaque tâche passe au plus une fois, et aucune n'en efface une autre. */
type Frames = { request: (run: () => void) => number; cancel: (id: number) => void };

export function createFrameQueue(frames: Frames) {
  const waiting = new Map<() => void, number>();
  return {
    add(task: () => void) {
      if (waiting.has(task)) return;
      waiting.set(task, frames.request(() => {
        waiting.delete(task);
        task();
      }));
    },
    clear() {
      for (const id of waiting.values()) frames.cancel(id);
      waiting.clear();
    },
  };
}
