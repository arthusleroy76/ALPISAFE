"use client";

/** Les avis partagés, par les fonctions SQL de leur migration. Interrupteur éteint : rien n'est demandé. */
import { readShared, type Review, type Shared } from "@/features/refuges/logique/avis";
import { providers } from "@/shared/providers";
import { loadSupabaseBrowserClient } from "@/shared/supabase/supabase-browser-lazy";

export type SendOutcome = "ok" | "account" | "refused" | "tooMany" | "removedByAdmin" | "error";

function outcomeOf(error: { code?: string; message?: string } | null): SendOutcome {
  if (!error) return "ok";
  if (error.message === "valeur_invalide") return "refused";
  if (error.message === "refuge_frequence") return "tooMany";
  if (error.message === "avis_retire") return "removedByAdmin";
  return error.code === "42501" ? "account" : "error";
}

async function call(name: string, args: Record<string, unknown>): Promise<{ outcome: SendOutcome; data: unknown }> {
  try {
    const supabase = providers.reviews.enabled ? await loadSupabaseBrowserClient() : null;
    if (!supabase) return { outcome: "error", data: null };
    const { data, error } = await supabase.rpc(name, args);
    return { outcome: outcomeOf(error), data: error ? null : data };
  } catch {
    return { outcome: "error", data: null };
  }
}

/** `null` : non lus, ce qui ne dit pas qu'il n'y en a aucun. La base prend 5 identifiants au plus. */
export async function sharedReviews(ids: string[]): Promise<Shared | null> {
  const { outcome, data } = await call("refuge_avis_publics", { p_structures: ids.slice(0, 5) });
  return outcome === "ok" ? readShared(data) : null;
}

export const publishReview = async ({ id, hut, rating, visitedOn, state, access, comment }: Review) =>
  (await call("refuge_avis_publier", { p_cle: id, p_structure: hut, p_note: rating, p_visite: visitedOn, p_etat: state, p_acces: access, p_retour: comment })).outcome;

export const withdrawReview = async (id: string) => (await call("refuge_avis_supprimer", { p_avis: id })).outcome;

export const reportReview = async (id: string) => (await call("refuge_avis_signaler", { p_avis: id })).outcome;
