"use client";

import { readSharedView, shareErrorKind, type OutgoingPoint, type ShareErrorKind, type SharedView } from "@/domain/sharing/share";
import { deleteLocal, readLocal, writeLocal } from "./live-track-store";
import { loadSupabaseBrowserClient } from "./supabase-browser-lazy";

/**
 * Partage de la trace en direct (fonctions SQL de `20261218000000_partage_en_direct.sql`), seulement depuis le
 * navigateur. N'appelle jamais Supabase si les comptes sont éteints (`loadSupabaseBrowserClient` renvoie alors `null`).
 */

/** Ce que l'appareil du propriétaire retient : le jeton clair y reste pour réafficher le lien, jamais sur le serveur. */
export type StoredShare = {
  id: string;
  userId: string;
  token: string;
  expiresAt: number;
  state: "actif" | "pause";
  /** Heure de mesure du dernier point envoyé : tout point plus récent attend dans la file. */
  sentThroughMs: number;
  livetrack: string | null;
  mapshare: string | null;
};

const LOCAL_KEY = "partage";

const isStored = (value: unknown): value is StoredShare => {
  const share = value as Partial<StoredShare> | null;
  return !!share && typeof share.id === "string" && typeof share.userId === "string" && typeof share.token === "string"
    && typeof share.expiresAt === "number" && (share.state === "actif" || share.state === "pause") && typeof share.sentThroughMs === "number";
};

export async function readStoredShare(): Promise<StoredShare | null> {
  try {
    const stored = await readLocal(LOCAL_KEY);
    return isStored(stored) ? stored : null;
  } catch {
    return null;
  }
}

export async function writeStoredShare(share: StoredShare | null): Promise<void> {
  try {
    if (share) await writeLocal(LOCAL_KEY, share);
    else await deleteLocal(LOCAL_KEY);
  } catch (error) {
    console.warn("Partage non gardé sur l'appareil", error);
  }
}

const toBase64Url = (bytes: Uint8Array) => btoa(String.fromCharCode(...bytes)).replaceAll("+", "-").replaceAll("/", "_").replace(/=+$/, "");

/** 32 octets tirés du générateur du navigateur : 43 caractères, impossibles à deviner. */
export const createShareToken = (): string => toBase64Url(crypto.getRandomValues(new Uint8Array(32)));

export async function sha256Hex(text: string): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
  return [...new Uint8Array(digest)].map((byte) => byte.toString(16).padStart(2, "0")).join("");
}

export async function createShare(options: { durationHours: number; livetrack: string | null; mapshare: string | null; userId: string }): Promise<{ outcome: ShareErrorKind; share: StoredShare | null }> {
  const supabase = await loadSupabaseBrowserClient();
  if (!supabase) return { outcome: "panne", share: null };
  const token = createShareToken();
  const { data, error } = await supabase.rpc("creer_partage", {
    p_empreinte: await sha256Hex(token), p_duree_heures: options.durationHours, p_livetrack: options.livetrack, p_mapshare: options.mapshare,
  });
  const outcome = shareErrorKind(error);
  if (outcome !== "ok" || typeof data !== "string") return { outcome: outcome === "ok" ? "panne" : outcome, share: null };
  const now = Date.now();
  return {
    outcome: "ok",
    share: { id: data, userId: options.userId, token, expiresAt: now + options.durationHours * 3_600_000, state: "actif", sentThroughMs: now, livetrack: options.livetrack, mapshare: options.mapshare },
  };
}

export async function sendSharePoints(shareId: string, points: OutgoingPoint[]): Promise<ShareErrorKind> {
  const supabase = await loadSupabaseBrowserClient();
  if (!supabase) return "panne";
  const { error } = await supabase.rpc("envoyer_positions", {
    p_partage: shareId,
    p_points: points.map((point) => ({ lat: point.lat, lon: point.lon, precision_m: point.accuracyM, mesure_le: point.measuredAt })),
  });
  return shareErrorKind(error);
}

export async function changeShareState(shareId: string, state: "actif" | "pause" | "termine" | "revoque"): Promise<ShareErrorKind> {
  const supabase = await loadSupabaseBrowserClient();
  if (!supabase) return "panne";
  const { error } = await supabase.rpc("changer_etat_partage", { p_partage: shareId, p_etat: state });
  return shareErrorKind(error);
}

/** Pour les proches, sans compte : le jeton lu dans le fragment du lien est le seul secret transmis. */
export async function fetchSharedView(token: string): Promise<SharedView | null> {
  const supabase = await loadSupabaseBrowserClient();
  if (!supabase) return null;
  const { data, error } = await supabase.rpc("voir_partage", { p_jeton: token });
  return error ? null : readSharedView(data);
}
