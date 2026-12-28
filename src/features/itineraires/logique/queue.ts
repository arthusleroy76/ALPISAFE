/**
 * File d'une demande à la fois : le relais Overpass refuse les demandes simultanées (429), même quand le tableau est refermé puis rouvert.
 * Ce que plus personne n'attend (`wanted` faux à son tour) n'est pas demandé et vaut `null`.
 */
export function createQueue() {
  let tail: Promise<unknown> = Promise.resolve();
  return <T>(task: () => Promise<T>, wanted: () => boolean): Promise<T | null> => {
    const next = tail.then(() => (wanted() ? task() : null));
    tail = next.catch(() => undefined);
    return next;
  };
}
