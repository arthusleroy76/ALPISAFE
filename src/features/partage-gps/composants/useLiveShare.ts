"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { garminLink, pendingSharePoints, reconcileShareState, shareDurationHours, SHARE_LIMITS, type ShareErrorKind } from "@/features/partage-gps/logique/share";
import { changeShareState, createShare, readShareState, readStoredShare, sendSharePoints, writeStoredShare, type StoredShare } from "@/features/partage-gps/donnees/live-share";
import { loadSupabaseBrowserClient } from "@/shared/supabase/supabase-browser-lazy";
import { providers } from "@/shared/providers";
import type { LiveTrack } from "./useLiveTrack";
import { useNow } from "@/shared/hooks/useNow";

export type ShareFormInput = { durationId: string; livetrack: string; mapshare: string };
export type ShareFormResult = { ok: true } | { ok: false; field?: "livetrack" | "mapshare"; error: ShareErrorKind | "invalid-duration" | "invalid-link" };

/**
 * Partage de la trace en direct, côté propriétaire. Rien ne part avant « Créer le lien » ; ensuite seuls les points
 * du suivi GPS déjà lancé sont envoyés, par lots, tant que le partage est actif. Les points mesurés pendant une
 * pause ne sont jamais envoyés : la reprise repart de l'heure de la reprise.
 */
export function useLiveShare(live: LiveTrack) {
  const [connectedUser, setConnectedUser] = useState<string | null>(null);
  const [stored, setStored] = useState<StoredShare | null>(null);
  const [sendFailing, setSendFailing] = useState(false);
  const [busy, setBusy] = useState(false);
  const inFlight = useRef(false);
  const shareRef = useRef<StoredShare | null>(null);
  const tick = useNow(15_000);

  const userRef = useRef<string | null>(null);
  useEffect(() => {
    userRef.current = connectedUser;
  }, [connectedUser]);

  const keep = useCallback((next: StoredShare | null) => {
    const userId = next?.userId ?? shareRef.current?.userId ?? userRef.current;
    shareRef.current = next;
    setStored(next);
    if (userId) void writeStoredShare(userId, next);
  }, []);

  // Session : seulement si les comptes sont allumés, jamais un appel sinon.
  useEffect(() => {
    if (!providers.accounts.enabled) return;
    let cancelled = false;
    let unsubscribe: (() => void) | undefined;
    loadSupabaseBrowserClient().then((supabase) => {
      if (!supabase || cancelled) return;
      supabase.auth.getSession().then(({ data }) => !cancelled && setConnectedUser(data.session?.user.id ?? null));
      const { data: subscription } = supabase.auth.onAuthStateChange((_event, session) => setConnectedUser(session?.user.id ?? null));
      unsubscribe = () => subscription.subscription.unsubscribe();
    });
    return () => {
      cancelled = true;
      unsubscribe?.();
    };
  }, []);

  useEffect(() => {
    if (!providers.accounts.enabled || !connectedUser) return;
    let cancelled = false;
    void readStoredShare(connectedUser).then((found) => {
      if (cancelled) return;
      shareRef.current = found;
      setStored(found);
    });
    return () => {
      cancelled = true;
      // Un autre compte (ou la déconnexion) : rien du partage précédent ne reste à l'écran ni en mémoire.
      shareRef.current = null;
      setStored(null);
    };
  }, [connectedUser]);

  // Un partage gardé par un autre compte n'est jamais montré ni alimenté.
  const share = stored && connectedUser && stored.userId === connectedUser ? stored : null;
  const expired = !!share && tick >= share.expiresAt;

  const { track } = live;
  useEffect(() => {
    if (!share || share.state !== "actif" || expired || !track || inFlight.current) return;
    const pending = pendingSharePoints(track, share.sentThroughMs, SHARE_LIMITS.batch);
    if (pending.length === 0) return;
    inFlight.current = true;
    void sendSharePoints(share.id, pending).then(async ({ outcome }) => {
      setSendFailing(outcome !== "ok" && outcome !== "inactif");
      const current = shareRef.current;
      if (outcome === "ok" && current && current.id === share.id) {
        // Doublons de reconnexion ou points hors fenêtre : ils ne peuvent plus être acceptés, la file passe devant.
        keep({ ...current, sentThroughMs: Date.parse(pending[pending.length - 1].measuredAt) });
      } else if (outcome === "clos") {
        // Terminé, révoqué ou expiré (ailleurs, ou à l'échéance) : plus rien à envoyer.
        keep(null);
      } else if (outcome === "inactif" && current && current.id === share.id) {
        // Souvent une pause décidée pendant l'envoi : on relit l'état au lieu de supposer que le partage est fermé.
        const server = await readShareState(share.id);
        if (server.reachable) {
          const next = reconcileShareState(server.state);
          const latest = shareRef.current;
          if (latest && latest.id === share.id) keep(next ? { ...latest, state: next } : null);
        }
      }
      inFlight.current = false;
    });
  }, [share, expired, track, tick, keep]);

  const create = useCallback(async (input: ShareFormInput): Promise<ShareFormResult> => {
    const hours = shareDurationHours(input.durationId);
    if (hours === null) return { ok: false, error: "invalid-duration" };
    const livetrack = garminLink("livetrack", input.livetrack);
    if (!livetrack.ok) return { ok: false, field: "livetrack", error: "invalid-link" };
    const mapshare = garminLink("mapshare", input.mapshare);
    if (!mapshare.ok) return { ok: false, field: "mapshare", error: "invalid-link" };
    if (!connectedUser) return { ok: false, error: "session" };
    setBusy(true);
    const { outcome, share: created } = await createShare({ durationHours: hours, livetrack: livetrack.url, mapshare: mapshare.url, userId: connectedUser });
    setBusy(false);
    if (!created) return { ok: false, error: outcome };
    setSendFailing(false);
    keep(created);
    return { ok: true };
  }, [connectedUser, keep]);

  /** Change l'état côté serveur, puis sur l'appareil. Rend `false` si le serveur n'a pas pu suivre (rien ne change alors). */
  const setState = useCallback(async (state: "actif" | "pause"): Promise<boolean> => {
    const current = shareRef.current;
    if (!current) return false;
    setBusy(true);
    const outcome = await changeShareState(current.id, state);
    setBusy(false);
    if (outcome !== "ok") return false;
    // La reprise repart de maintenant : ce qui a été mesuré pendant la pause n'est jamais partagé.
    keep({ ...current, state, sentThroughMs: state === "actif" ? Math.max(current.sentThroughMs, Date.now()) : current.sentThroughMs });
    return true;
  }, [keep]);

  /** Arrêt ou révocation : les positions sont effacées côté serveur, le lien ne montre plus rien. */
  const close = useCallback(async (how: "termine" | "revoque"): Promise<boolean> => {
    const current = shareRef.current;
    if (!current) return false;
    setBusy(true);
    const outcome = await changeShareState(current.id, how);
    setBusy(false);
    if (outcome !== "ok" && outcome !== "clos") return false;
    keep(null);
    return true;
  }, [keep]);

  return {
    available: providers.accounts.enabled && !!connectedUser,
    share, expired, sendFailing, busy,
    create, pause: () => setState("pause"), resume: () => setState("actif"),
    stop: () => close("termine"), revoke: () => close("revoque"),
  };
}

export type LiveShare = ReturnType<typeof useLiveShare>;
