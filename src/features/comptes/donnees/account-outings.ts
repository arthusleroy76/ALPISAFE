"use client";

import {
  readAccountOuting,
  saveSortieOutcome,
  sortieOutcome,
  type SaveSortieOutcome,
  type SortieOutcome,
} from "@/features/comptes/logique/outings";
import { withoutPrivate } from "@/features/preparation-sorties/logique/sortie/on-device";
import type { SavedOuting } from "@/features/preparation-sorties/logique/sortie/saved";
import { loadSupabaseBrowserClient } from "@/shared/supabase/supabase-browser-lazy";

/**
 * Accès à la table `public.sorties` du compte Supabase, seulement depuis le navigateur. N'appelle jamais
 * Supabase si les comptes sont éteints (`loadSupabaseBrowserClient` renvoie alors `null`).
 */
const TABLE = "sorties";
/** Jamais `data` : la liste ne charge pas les traces GPX de chaque sortie du compte. */
export const SUMMARY_COLUMNS = "id, title, saved_at, updated_at";

export type AccountOutingSummary = { id: string; title: string; savedAt: string; updatedAt: string };

export async function listAccountOutings(): Promise<{ outcome: SortieOutcome; outings: AccountOutingSummary[] }> {
  const supabase = await loadSupabaseBrowserClient();
  if (!supabase) return { outcome: "panne", outings: [] };
  const { data, error } = await supabase.from(TABLE).select(SUMMARY_COLUMNS).order("saved_at", { ascending: false });
  if (error) return { outcome: sortieOutcome(error), outings: [] };
  const rows = (data ?? []) as Array<{ id: string; title: string; saved_at: string; updated_at: string }>;
  return { outcome: "ok", outings: rows.map((row) => ({ id: row.id, title: row.title, savedAt: row.saved_at, updatedAt: row.updated_at })) };
}

export async function getAccountOuting(id: string): Promise<{ outcome: SortieOutcome; outing: SavedOuting | null }> {
  const supabase = await loadSupabaseBrowserClient();
  if (!supabase) return { outcome: "panne", outing: null };
  const { data, error } = await supabase.from(TABLE).select("data").eq("id", id).maybeSingle();
  if (error) return { outcome: sortieOutcome(error), outing: null };
  return { outcome: "ok", outing: readAccountOuting(data) };
}

export async function saveAccountOuting(outing: SavedOuting): Promise<SaveSortieOutcome> {
  const supabase = await loadSupabaseBrowserClient();
  if (!supabase) return "panne";
  const { error } = await supabase.from(TABLE).upsert({ id: outing.id, title: outing.title, saved_at: outing.savedAt, data: withoutPrivate(outing) });
  return saveSortieOutcome(error);
}

export async function removeAccountOuting(id: string): Promise<SortieOutcome> {
  const supabase = await loadSupabaseBrowserClient();
  if (!supabase) return "panne";
  const { error } = await supabase.from(TABLE).delete().eq("id", id);
  return sortieOutcome(error);
}
