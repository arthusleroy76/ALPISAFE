"use client";

import type { FormEvent } from "react";
import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { PASSWORD_MIN_LENGTH, checkPassword } from "@/features/comptes/logique/accounts";
import { frCompte } from "@/shared/i18n/fr-compte";
import { createSupabaseBrowserClient } from "@/shared/supabase/supabase-browser";

const t = frCompte.compte;

export function NouveauMotDePasseClient() {
  const supabase = useMemo(() => createSupabaseBrowserClient(), []);
  const [checking, setChecking] = useState(true);
  const [hasSession, setHasSession] = useState(false);
  const [password, setPassword] = useState("");
  const [sending, setSending] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [done, setDone] = useState(false);

  useEffect(() => {
    if (!supabase) return;
    // Le lien du courriel exige une session (posée par le proxy ou `compte/retour`) : sans elle, le lien est mort.
    supabase.auth.getUser().then(({ data, error }) => {
      setHasSession(!error && !!data.user);
      setChecking(false);
    });
  }, [supabase]);

  if (!supabase) return null;

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    if (!checkPassword(password).ok) {
      setMessage(t.passwordTooShort);
      return;
    }
    setSending(true);
    setMessage(null);
    try {
      const { error } = await supabase!.auth.updateUser({ password });
      if (error) {
        setMessage(t.genericError);
        return;
      }
      setDone(true);
      setMessage(t.newPasswordSuccess);
    } finally {
      setSending(false);
    }
  }

  if (checking) return <p className="hint" aria-live="polite">{t.checking}</p>;

  if (!hasSession) {
    return (
      <>
        <p className="notice notice-warn" aria-live="polite">{t.linkDead}</p>
        <p><Link href="/fr/compte" className="compte-back">{t.backToAccount}</Link></p>
      </>
    );
  }

  return (
    <form className="compte-form" onSubmit={onSubmit} aria-label={t.newPasswordTitle}>
      <label className="compte-field"><span>{t.newPasswordLabel}</span><input type="password" autoComplete="new-password" required minLength={PASSWORD_MIN_LENGTH} aria-describedby="compte-mdp-aide" value={password} disabled={done} onChange={(e) => setPassword(e.target.value)} /></label>
      <p className="hint" id="compte-mdp-aide">{t.passwordHint}</p>
      <button type="submit" className="button button-primary" data-tone="normal" disabled={sending || done}>{sending ? t.newPasswordSending : t.newPasswordSubmit}</button>
      <div aria-live="polite">{message && <p className="notice compte-message">{message}</p>}</div>
      {done && <p><Link href="/fr/compte" className="compte-back">{t.backToAccount}</Link></p>}
    </form>
  );
}
