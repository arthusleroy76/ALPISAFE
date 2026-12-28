/**
 * Relais des postes nivo-météorologiques de Météo-France, côté serveur : un seul fichier compressé par année, gardé une heure.
 * La demande du navigateur ne porte aucune coordonnée : il reçoit les derniers relevés et choisit les postes proches lui-même.
 */
import { gunzipSync } from "node:zlib";
import { dailyDepths, HISTORY_DAYS } from "@/features/meteo-avalanches/meteo/logique/depth-history";
import { NIVO_MAX_AGE_SECONDS, parseNivo, type Post } from "@/features/meteo-avalanches/meteo/logique/nivo";
import type { PostsAnswer } from "@/features/meteo-avalanches/meteo/donnees/snow-server";
import { providers } from "@/shared/providers";

const KEEP_MS = 60 * 60_000;
const RETRY_MS = 60_000;
const FETCH_TIMEOUT_MS = 12_000;

type Options = { base: string; fetcher?: (url: string, init?: RequestInit) => Promise<Response>; now?: () => number };

export function createNivoRelay({ base, fetcher = fetch, now = Date.now }: Options) {
  let kept: { answer: Promise<PostsAnswer>; until: number } | null = null;

  const file = async (year: number) => {
    const response = await fetcher(`${base}/nivo_${year}.csv.gz`, { cache: "no-store", signal: AbortSignal.timeout(FETCH_TIMEOUT_MS) });
    if (!response.ok) return null;
    return parseNivo(gunzipSync(Buffer.from(await response.arrayBuffer())).toString("utf8"));
  };

  const load = async (): Promise<PostsAnswer> => {
    const time = now();
    const year = new Date(time).getUTCFullYear();
    const oldest = new Date(time - HISTORY_DAYS * 86_400_000).getUTCFullYear();
    try {
      const files = await Promise.all((oldest < year ? [year, oldest] : [year]).map(file));
      if (files.every((posts) => posts === null)) return { status: "failed" };
      const latest = new Map<string, Post>();
      for (const post of files.flatMap((posts) => posts ?? [])) {
        const other = latest.get(post.code);
        const newer = !other || post.measuredAt > other.measuredAt ? post : other;
        latest.set(post.code, other ? { ...newer, history: dailyDepths([...(other.history ?? []), ...(post.history ?? [])], "Europe/Paris") } : newer);
      }
      const posts = [...latest.values()].filter((post) => time / 1000 - post.measuredAt <= NIVO_MAX_AGE_SECONDS);
      return { status: "ok", posts, receivedAt: time };
    } catch (error) {
      console.warn("Postes nivo de Météo-France injoignables", error);
      return { status: "failed" };
    }
  };

  return (): Promise<PostsAnswer> => {
    if (base === "off") return Promise.resolve({ status: "failed" });
    if (!kept || now() >= kept.until) {
      const entry = { answer: load(), until: now() + KEEP_MS };
      void entry.answer.then((answer) => { if (answer.status === "failed") entry.until = now() + RETRY_MS; });
      kept = entry;
    }
    return kept.answer;
  };
}

export const readNivo = createNivoRelay({ base: providers.nivoFr.enabled ? providers.nivoFr.url : "off" });
