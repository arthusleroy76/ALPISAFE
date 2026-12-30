import type { Page } from "@playwright/test";

/** Sorties fictives posées dans IndexedDB, et leur relecture. */
export const day = (offset: number) => {
  const date = new Date();
  date.setDate(date.getDate() + offset);
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
};

type Seed = { id: string; title?: string; status?: string; date?: string; days?: string; done?: { on: string; note: string }; period?: { from: string; to: string }; area?: string; place?: { kind: string; name: string; lat: number; lng: number }; gpx?: string };

export function outing({ id, title = id, status = "preparation", date = "", days = "", done, period, area = "Massif fictif", place, gpx }: Seed) {
  return {
    version: 1, id, savedAt: "2026-12-01T10:00:00.000Z", title, status, ...(done && { done }),
    ...(gpx && { main: { fileName: "fictive.gpx", text: gpx, demo: false } }),
    details: { area, date, days, participants: [], checks: {} },
    prep: { place: { kind: "massif", name: area, where: "France", lat: 45.38, lng: 6.83, zoom: 10, source: "alpisafe", url: null, ...place }, ...(period && { period }) },
  };
}

export type Stored = ReturnType<typeof outing> & { done: { on: string; note: string } | null; checklist: unknown[] };

export const stored = (page: Page) => page.evaluate(() => new Promise<unknown[]>((resolve, reject) => {
  const request = indexedDB.open("alpisafe", 1);
  request.onupgradeneeded = () => request.result.createObjectStore("sorties", { keyPath: "id" });
  request.onsuccess = () => {
    const read = request.result.transaction("sorties").objectStore("sorties").getAll();
    read.onsuccess = () => { request.result.close(); resolve(read.result); };
    read.onerror = () => reject(read.error);
  };
})) as Promise<Stored[]>;

const write = (page: Page, outings: unknown[], clear: boolean) => page.evaluate(({ outings, clear }) => new Promise<void>((resolve, reject) => {
  const request = indexedDB.open("alpisafe", 1);
  request.onupgradeneeded = () => request.result.createObjectStore("sorties", { keyPath: "id" });
  request.onsuccess = () => {
    const transaction = request.result.transaction("sorties", "readwrite");
    if (clear) transaction.objectStore("sorties").clear();
    for (const item of outings) transaction.objectStore("sorties").put(item);
    transaction.oncomplete = () => { request.result.close(); resolve(); };
    transaction.onerror = () => reject(transaction.error);
  };
}), { outings, clear });

/** Ouvre le carnet avec ces sorties et elles seules. */
export async function seed(page: Page, outings: unknown[]) {
  await page.goto("/fr/sorties");
  await write(page, outings, true);
  await page.reload();
}

export const clearOutings = (page: Page) => write(page, [], true);
