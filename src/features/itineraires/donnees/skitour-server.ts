/**
 * Relais de l'API de Skitour, côté serveur : la clé n'en sort jamais, ni dans une réponse ni dans un journal.
 * Conditions lues le 24/12/2026 : 1 000 demandes par 24 h et 60 par minute, une clé par application.
 * Les plafonds valent par instance de serveur.
 */
import { parseSkitourOutings, parseSkitourTopo, parseSkitourTopos, type SkitourTopoAnswer, type SkitourToposAnswer } from "@/features/itineraires/logique/skitour";

const API = "https://skitour.fr/api";
const KEEP_MS = 3_600_000;
const MINUTE_MS = 60_000;
const DAY_MS = 24 * 3_600_000;
const PER_MINUTE = 30;
const PER_DAY = 900;
/** Sorties récentes demandées par topo. */
const OUTINGS = 5;

type Options = { key: string; fetcher?: (url: string, init?: RequestInit) => Promise<Response>; now?: () => number };
type Read<T> = { status: "ok"; value: T; receivedAt: number } | { status: "busy" } | { status: "failed" };

export function createSkitourSource({ key, fetcher = fetch, now = Date.now }: Options) {
  const kept = new Map<string, { answer: Promise<Read<unknown>>; until: number }>();
  let sent: number[] = [];

  const ask = async <T>(path: string, parse: (json: unknown) => T | null): Promise<Read<T>> => {
    try {
      // `redirect: "error"` : l'en-tête de la clé ne suit jamais une redirection.
      const response = await fetcher(`${API}${path}`, { headers: { cle: key }, redirect: "error", cache: "no-store", signal: AbortSignal.timeout(10_000) });
      const value = response.ok ? parse(await response.json()) : null;
      if (value !== null) return { status: "ok", value, receivedAt: now() };
      console.warn("Réponse de Skitour illisible", response.status);
    } catch (error) {
      // Le nom de l'erreur seulement : un message pourrait reprendre la demande.
      console.warn("Skitour injoignable", error instanceof Error ? error.name : "");
    }
    return { status: "failed" };
  };

  const read = <T>(path: string, parse: (json: unknown) => T | null): Promise<Read<T>> => {
    if (!key) return Promise.resolve({ status: "failed" });
    const time = now();
    for (const [known, entry] of kept) if (time >= entry.until) kept.delete(known);
    const known = kept.get(path);
    if (known) return known.answer as Promise<Read<T>>;
    sent = sent.filter((at) => time - at < DAY_MS);
    if (sent.length >= PER_DAY || sent.filter((at) => time - at < MINUTE_MS).length >= PER_MINUTE) return Promise.resolve({ status: "busy" });
    sent.push(time);
    const entry = { answer: ask(path, parse), until: time + KEEP_MS };
    kept.set(path, entry);
    void entry.answer.then((answer) => { if (answer.status !== "ok" && kept.get(path) === entry) kept.delete(path); });
    return entry.answer;
  };

  return {
    /** La position arrive déjà arrondie au centième de degré. */
    async topos({ lat, lng }: { lat: number; lng: number }): Promise<SkitourToposAnswer> {
      const found = await read(`/topos?${new URLSearchParams({ ll: `${lat},${lng}` })}`, parseSkitourTopos);
      return found.status === "ok" ? { status: "ok", topos: found.value, receivedAt: found.receivedAt } : found;
    },
    async topo(id: number): Promise<SkitourTopoAnswer> {
      const sheet = await read(`/topo/${id}`, (json) => parseSkitourTopo(json, id));
      if (sheet.status !== "ok") return sheet;
      const outings = await read(`/sorties?${new URLSearchParams({ t: String(id), l: String(OUTINGS) })}`, parseSkitourOutings);
      if (outings.status !== "ok") return outings;
      return { status: "ok", topo: sheet.value, outings: outings.value.slice(0, OUTINGS), receivedAt: outings.receivedAt };
    },
  };
}

/** La clé n'existe que sur le serveur : jamais de variable `NEXT_PUBLIC_*`. */
const KEY = process.env.SKITOUR_API_KEY?.trim() ?? "";
export const skitourConfigured = KEY !== "";
export const skitourSource = createSkitourSource({ key: KEY });
