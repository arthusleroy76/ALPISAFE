/**
 * Relais du fichier des incidents routiers de Navarre (CSV sans CORS). Le fichier entier est lu une fois par quart d'heure
 * (l'éditeur demande 10 s entre deux requêtes) et rendu à tous : AlpiSafe ne reçoit aucun point.
 * L'adresse reste côté serveur, hors de `providers`, pour ne rien ajouter au code envoyé au navigateur.
 */
import { createFileRelay } from "@/features/routes-et-cols/donnees/bison-server";
import { parseNavarre, type NavarreFile } from "@/features/routes-et-cols/logique/navarre";

/** `off` : source coupée par configuration. */
export type NavarreAnswer = ({ status: "ok"; readAt: number } & NavarreFile) | { status: "failed" } | { status: "off" };

const DEFAULT_URL = "https://datosabiertos.navarra.es/dataset/f7cafe87-6a49-452e-b846-336c12d6a279/resource/9323f68f-9c8f-47e1-884c-d6985b957606/download/incidenciasdecarreteras.csv";
export const navarreUrl = process.env.NAVARRA_ROADS_URL || DEFAULT_URL;
export const navarreEnabled = navarreUrl !== "off";

type Options = Parameters<typeof createFileRelay>[2];

export function createNavarreRelay({ url, fetcher, now = Date.now }: Options) {
  const relay = createFileRelay<NavarreFile & { readAt: number }>("Navarre", (body, at) => {
    const file = parseNavarre(body);
    return file && { ...file, readAt: at };
  }, { url, fetcher, now });
  return { read: (): Promise<NavarreAnswer> => (url === "off" ? Promise.resolve({ status: "off" }) : relay.read()) };
}

export const navarreRelay = createNavarreRelay({ url: navarreUrl });
