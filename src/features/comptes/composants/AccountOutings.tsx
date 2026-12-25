"use client";

import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import {
  getAccountOuting,
  listAccountOutings,
  removeAccountOuting,
  saveAccountOuting,
  type AccountOutingSummary,
} from "@/features/comptes/donnees/account-outings";
import { loadSupabaseBrowserClient } from "@/shared/supabase/supabase-browser-lazy";
import type { SavedOuting } from "@/features/preparation-sorties/logique/sortie/saved";
import type { SaveSortieOutcome, SortieOutcome } from "@/features/comptes/logique/outings";
import { fr } from "@/shared/i18n/fr";
import { providers } from "@/shared/providers";
import { when } from "@/features/preparation-sorties/composants/atelier/SavedOutings";

/**
 * Sorties gardées dans le compte (Supabase, derrière `providers.accounts`) : rien ici n'est appelé ni
 * affiché tant que les comptes sont éteints ou qu'on n'est pas connecté (aucun faux bouton).
 */
type ListStatus = "loading" | "ready" | "error";

type AccountApi = {
  listStatus: ListStatus;
  outings: AccountOutingSummary[];
  retry: () => Promise<void>;
  keep: (outing: SavedOuting) => Promise<SaveSortieOutcome>;
  open: (id: string) => Promise<{ outcome: SortieOutcome; outing: SavedOuting | null }>;
  remove: (id: string) => Promise<boolean>;
};

const AccountContext = createContext<AccountApi | null>(null);

export function AccountOutingsProvider({ children }: { children: ReactNode }) {
  const [connected, setConnected] = useState(false);
  const [outings, setOutings] = useState<AccountOutingSummary[]>([]);
  const [listStatus, setListStatus] = useState<ListStatus>("loading");
  // Un jeton par appel : une réponse qui revient après qu'un autre appel soit parti (changement de compte
  // en cours) est ignorée, pour ne jamais montrer la liste d'un compte qui n'est plus celui connecté.
  const requestRef = useRef(0);

  useEffect(() => {
    let cancelled = false;
    let unsubscribe: (() => void) | undefined;
    loadSupabaseBrowserClient().then((supabase) => {
      if (!supabase || cancelled) return;
      supabase.auth.getSession().then(({ data }) => setConnected(!!data.session));
      const { data: subscription } = supabase.auth.onAuthStateChange((_event, session) => {
        setConnected(!!session);
        // Déconnexion, ou changement de compte en cours : la liste du compte précédent ne doit plus s'afficher.
        if (!session) {
          setOutings([]);
          setListStatus("loading");
        }
      });
      unsubscribe = () => subscription.subscription.unsubscribe();
    });
    return () => {
      cancelled = true;
      unsubscribe?.();
    };
  }, []);

  /** Pour les actions explicites (garder, supprimer, réessayer) : hors effet, peut être appelée directement. */
  const load = async () => {
    const requestId = ++requestRef.current;
    const result = await listAccountOutings();
    if (requestId !== requestRef.current) return;
    if (result.outcome === "ok") {
      setOutings(result.outings);
      setListStatus("ready");
    } else {
      setOutings([]);
      setListStatus("error");
    }
  };

  useEffect(() => {
    if (!connected) return;
    const requestId = ++requestRef.current;
    listAccountOutings().then((result) => {
      if (requestId !== requestRef.current) return;
      if (result.outcome === "ok") {
        setOutings(result.outings);
        setListStatus("ready");
      } else {
        setOutings([]);
        setListStatus("error");
      }
    });
  }, [connected]);

  const api: AccountApi | null = !providers.accounts.enabled || !connected ? null : {
    listStatus,
    outings,
    retry: load,
    keep: async (outing) => {
      const outcome = await saveAccountOuting(outing);
      if (outcome === "ok") await load();
      return outcome;
    },
    open: (id) => getAccountOuting(id),
    remove: async (id) => {
      const outcome = await removeAccountOuting(id);
      if (outcome === "ok") await load();
      return outcome === "ok";
    },
  };

  return <AccountContext.Provider value={api}>{children}</AccountContext.Provider>;
}

const useAccount = () => useContext(AccountContext);

const SAVE_MESSAGES: Record<SaveSortieOutcome, string> = {
  ok: fr.account.kept,
  limite: fr.account.limitReached,
  taille: fr.account.tooLarge,
  refuse: fr.account.refused,
  "acces-refuse": fr.account.accessDenied,
  "non-connecte": fr.account.notConnected,
  panne: fr.account.failure,
};

/** Bouton « Garder aussi dans mon compte » d'une sortie enregistrée sur l'appareil, avec confirmation du remplacement. */
export function KeepInAccountButton({ outing }: { outing: SavedOuting }) {
  const account = useAccount();
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  if (!account) return null;

  // La liste n'a pas pu être vérifiée : impossible de savoir si on remplacerait une sortie déjà gardée, on bloque l'envoi.
  if (account.listStatus === "error") {
    return (
      <>
        <p role="alert" className="hint">{fr.account.listFailed}</p>
        <button type="button" className="button button-quiet" onClick={() => void account.retry()}>{fr.account.retry}</button>
      </>
    );
  }

  const existing = account.outings.find((item) => item.id === outing.id);
  const loading = account.listStatus === "loading";

  const keep = async () => {
    setBusy(true);
    setMessage(null);
    try {
      const outcome = await account.keep(outing);
      setMessage(SAVE_MESSAGES[outcome]);
      setConfirming(false);
    } catch {
      setMessage(fr.account.failure);
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      {confirming && existing ? (
        <>
          <p role="alert">{fr.account.replaceConfirm(when.format(new Date(existing.savedAt)), when.format(new Date(outing.savedAt)))}</p>
          <button type="button" className="button" disabled={busy} onClick={() => void keep()}>{fr.account.replaceConfirmButton}</button>
          <button type="button" className="button button-quiet" disabled={busy} onClick={() => setConfirming(false)}>{fr.account.cancel}</button>
        </>
      ) : (
        <button type="button" className="button button-quiet" disabled={busy || loading} onClick={() => (existing ? setConfirming(true) : void keep())}>
          {busy ? fr.account.keeping : fr.account.keepButton}
        </button>
      )}
      <p aria-live="polite" className="hint">{message}</p>
    </>
  );
}

/** Phrase affichée une seule fois, seulement quand le bouton « Garder aussi dans mon compte » est proposé. */
export function AccountHint() {
  const account = useAccount();
  return account ? <p className="hint">{fr.account.where}</p> : null;
}

/** Bloc « Dans mon compte » : les sorties déjà gardées, à ouvrir ou à supprimer du compte. */
export function AccountOutingsList({ onOpen }: { onOpen: (outing: SavedOuting) => void }) {
  const account = useAccount();
  const [doomed, setDoomed] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  if (!account || account.outings.length === 0) return null;

  const open = async (id: string) => {
    setBusyId(id);
    setError(null);
    try {
      const { outcome, outing } = await account.open(id);
      if (outcome !== "ok") setError(fr.account.openFailed);
      else if (outing) onOpen(outing);
      else setError(fr.account.unopenable);
    } catch {
      setError(fr.account.openFailed);
    } finally {
      setBusyId(null);
    }
  };

  const remove = async (id: string) => {
    setBusyId(id);
    setError(null);
    try {
      const ok = await account.remove(id);
      if (!ok) setError(fr.account.deleteFailed);
      setDoomed(null);
    } catch {
      setError(fr.account.deleteFailed);
    } finally {
      setBusyId(null);
    }
  };

  return (
    <section aria-labelledby="account-outings-title" className="stack">
      <h2 id="account-outings-title">{fr.account.title}</h2>
      {error && <p role="alert" className="notice notice-warn">{error}</p>}
      <ul className="saved" aria-label={fr.account.title}>
        {account.outings.map((outing) => (
          <li key={outing.id}>
            <p><strong>{outing.title}</strong></p>
            <p className="hint">Enregistrée le {when.format(new Date(outing.savedAt))}</p>
            <div className="row">
              <button type="button" className="button" disabled={busyId === outing.id} onClick={() => void open(outing.id)} aria-label={fr.account.open(outing.title)}>Ouvrir</button>
              {doomed === outing.id ? (
                <>
                  <button type="button" className="button" disabled={busyId === outing.id} onClick={() => void remove(outing.id)}>{fr.account.removeConfirm}</button>
                  <button type="button" className="button button-quiet" disabled={busyId === outing.id} onClick={() => setDoomed(null)}>{fr.account.cancel}</button>
                </>
              ) : (
                <button type="button" className="button button-quiet" disabled={busyId === outing.id} onClick={() => setDoomed(outing.id)} aria-label={fr.account.remove(outing.title)}>Supprimer du compte</button>
              )}
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}
