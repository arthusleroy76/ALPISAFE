"use client";

import type { FormEvent, ReactNode } from "react";
import { Suspense, useEffect, useEffectEvent, useMemo, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { PASSWORD_MIN_LENGTH, checkPassword, deleteAccountOutcome, emailMatches, resetPasswordOutcome, signInOutcome, signUpOutcome } from "@/features/comptes/logique/accounts";
import { frCompte } from "@/shared/i18n/fr-compte";
import { gardienLink } from "@/shared/i18n/fr-refuges-gardien-lien";
import { providers } from "@/shared/providers";
import { Fusion } from "@/ui/composants/Fusion";
import { createSupabaseBrowserClient } from "@/shared/supabase/supabase-browser";

const t = frCompte.compte;

type Supabase = NonNullable<ReturnType<typeof createSupabaseBrowserClient>>;
type TabId = "creer" | "connecter";
const TABS: Array<{ id: TabId; label: string }> = [
  { id: "creer", label: t.tabSignUp },
  { id: "connecter", label: t.tabSignIn },
];

/** Message d'un formulaire : dit en mots, jamais par la couleur seule ; la zone vivante existe avant le texte. */
function Message({ text }: { text: string | null }) {
  return <div aria-live="polite">{text && <p className="notice compte-message">{text}</p>}</div>;
}

function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className="compte-field">
      <span>{label}</span>
      {children}
    </label>
  );
}

function retourUrl(suite?: "nouveau-mot-de-passe"): string {
  const url = `${window.location.origin}/fr/compte/retour`;
  return suite ? `${url}?suite=${suite}` : url;
}

/** Signale un lien mort (`?erreur=lien`) ; à part sous `Suspense`, comme `PanelUrl`. */
function ErreurUrl({ onErreur }: { onErreur: (dead: boolean) => void }) {
  const params = useSearchParams();
  const ask = useEffectEvent(onErreur);
  useEffect(() => ask(params.get("erreur") === "lien"), [params]);
  return null;
}

function SignUpForm({ supabase }: { supabase: Supabase }) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [sending, setSending] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    if (!checkPassword(password).ok) {
      setMessage(t.passwordTooShort);
      return;
    }
    setSending(true);
    setMessage(null);
    try {
      const { error } = await supabase.auth.signUp({ email, password, options: { emailRedirectTo: retourUrl() } });
      setMessage(signUpOutcome(error) === "ok" ? t.checkInbox : t.genericError);
    } finally {
      setSending(false);
    }
  }

  return (
    <form className="compte-form" onSubmit={onSubmit} aria-label={t.tabSignUp}>
      <Field label={t.emailLabel}><input type="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} /></Field>
      <Field label={t.passwordLabel}><input type="password" autoComplete="new-password" required minLength={PASSWORD_MIN_LENGTH} aria-describedby="compte-mdp-aide" value={password} onChange={(e) => setPassword(e.target.value)} /></Field>
      <p className="hint" id="compte-mdp-aide">{t.passwordHint}</p>
      <button type="submit" className="button button-primary" data-tone="valide" disabled={sending}>{sending ? t.signUpSending : t.signUpSubmit}</button>
      <Message text={message} />
    </form>
  );
}

function SignInForm({ supabase }: { supabase: Supabase }) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [sending, setSending] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [forgot, setForgot] = useState(false);
  const [forgotEmail, setForgotEmail] = useState("");
  const [forgotSending, setForgotSending] = useState(false);
  const [forgotMessage, setForgotMessage] = useState<string | null>(null);

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    setSending(true);
    setMessage(null);
    try {
      const { error } = await supabase.auth.signInWithPassword({ email, password });
      const outcome = signInOutcome(error);
      setMessage(outcome === "identifiants" ? t.signInError : outcome === "panne" ? t.serviceUnavailable : null);
    } finally {
      setSending(false);
    }
  }

  async function onForgotSubmit(event: FormEvent) {
    event.preventDefault();
    setForgotSending(true);
    setForgotMessage(null);
    try {
      const { error } = await supabase.auth.resetPasswordForEmail(forgotEmail, { redirectTo: retourUrl("nouveau-mot-de-passe") });
      // Toujours la même réponse, que l'adresse ait un compte ou non : seule une vraie panne technique dit autre chose.
      setForgotMessage(resetPasswordOutcome(error) === "ok" ? t.resetSent : t.genericError);
    } finally {
      setForgotSending(false);
    }
  }

  return (
    <div className="compte-signin">
      <form className="compte-form" onSubmit={onSubmit} aria-label={t.tabSignIn}>
        <Field label={t.emailLabel}><input type="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} /></Field>
        <Field label={t.passwordLabel}><input type="password" autoComplete="current-password" required value={password} onChange={(e) => setPassword(e.target.value)} /></Field>
        <button type="submit" className="button button-primary" data-tone="valide" disabled={sending}>{sending ? t.signInSending : t.signInSubmit}</button>
        <Message text={message} />
      </form>
      <button type="button" className="button button-quiet compte-forgot" aria-expanded={forgot} onClick={() => setForgot((open) => !open)}>{t.forgotLink}</button>
      {forgot && (
        <form className="compte-form" onSubmit={onForgotSubmit} aria-label={t.forgotTitle}>
          <Field label={t.emailLabel}><input type="email" autoComplete="email" required value={forgotEmail} onChange={(e) => setForgotEmail(e.target.value)} /></Field>
          <button type="submit" className="button button-primary" data-tone="valide" disabled={forgotSending}>{forgotSending ? t.forgotSending : t.forgotSubmit}</button>
          <Message text={forgotMessage} />
        </form>
      )}
    </div>
  );
}

/** Section « Supprimer mon compte », connecté seulement : confirmation par l'adresse e-mail tapée. */
function DeleteAccountSection({ supabase, email, onDeleted }: { supabase: Supabase; email: string; onDeleted: () => void }) {
  const [typed, setTyped] = useState("");
  const [password, setPassword] = useState("");
  const [sending, setSending] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const confirmed = emailMatches(typed, email);

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    setSending(true);
    setMessage(null);
    try {
      // Le mot de passe, redemandé ici, bloque une session volée : une base à jour le vérifie aussi (`amr` récent).
      const { error: authError } = await supabase.auth.signInWithPassword({ email, password });
      if (authError) {
        setMessage(t.deletePasswordIncorrect);
        return;
      }
      const { error } = await supabase.rpc("supprimer_mon_compte");
      const outcome = deleteAccountOutcome(error);
      if (outcome === "ok") {
        await supabase.auth.signOut({ scope: "local" });
        onDeleted();
        return;
      }
      setMessage(
        outcome === "reconnecte" ? t.deleteReconnect
        : outcome === "mot-de-passe" ? t.deletePasswordRequired
        : outcome === "panne" ? t.deleteFailure
        : t.deleteRefused,
      );
    } catch {
      setMessage(t.deleteFailure);
    } finally {
      setPassword("");
      setSending(false);
    }
  }

  return (
    <form className="compte-form compte-danger" onSubmit={onSubmit} aria-label={t.deleteTitle}>
      <h2>{t.deleteTitle}</h2>
      <p className="compte-warning">{t.deleteWarning}</p>
      <Field label={t.deleteConfirmLabel}><input type="email" autoComplete="off" required value={typed} onChange={(e) => setTyped(e.target.value)} /></Field>
      <Field label={t.deletePasswordLabel}><input type="password" autoComplete="current-password" required value={password} onChange={(e) => setPassword(e.target.value)} /></Field>
      <button type="submit" className="button button-primary" data-tone="danger" disabled={!confirmed || password === "" || sending}>{sending ? t.deleteSending : t.deleteSubmit}</button>
      <Message text={message} />
    </form>
  );
}

export function CompteClient() {
  const supabase = useMemo(() => createSupabaseBrowserClient(), []);
  const [tab, setTab] = useState<TabId>("creer");
  const [checking, setChecking] = useState(true);
  const [connectedEmail, setConnectedEmail] = useState<string | null>(null);
  const [signingOut, setSigningOut] = useState(false);
  const [deadLink, setDeadLink] = useState(false);
  const [accountDeleted, setAccountDeleted] = useState(false);

  useEffect(() => {
    if (!supabase) return;
    supabase.auth.getSession().then(({ data }) => {
      setConnectedEmail(data.session?.user.email ?? null);
      setChecking(false);
    });
    const { data: subscription } = supabase.auth.onAuthStateChange((_event, session) => setConnectedEmail(session?.user.email ?? null));
    return () => subscription.subscription.unsubscribe();
  }, [supabase]);

  if (!supabase) return null;

  async function onSignOut() {
    setSigningOut(true);
    try {
      await supabase!.auth.signOut();
    } finally {
      setSigningOut(false);
    }
  }

  return (
    <div className="compte">
      <Suspense fallback={null}><ErreurUrl onErreur={setDeadLink} /></Suspense>
      {accountDeleted ? (
        <p className="notice" aria-live="polite">{t.deleteSuccess}</p>
      ) : checking ? (
        <p className="hint" aria-live="polite">{t.checking}</p>
      ) : connectedEmail ? (
        <>
          <section className="compte-session" aria-live="polite">
            <p className="compte-identity">{t.connectedAs(connectedEmail)}</p>
            {providers.guardians.enabled && <Link href="/fr/refuges/gardien" className="compte-back">{gardienLink}</Link>}
            <button type="button" className="button" data-tone="moyen" onClick={onSignOut} disabled={signingOut}>{signingOut ? t.signingOut : t.signOut}</button>
          </section>
          <DeleteAccountSection supabase={supabase} email={connectedEmail} onDeleted={() => setAccountDeleted(true)} />
        </>
      ) : (
        <>
          {deadLink && <p className="notice notice-warn" aria-live="polite">{t.linkDead}</p>}
          <div role="tablist" aria-label={t.title} className="compte-tabs">
            <Fusion />
            {TABS.map((item) => (
              <button
                key={item.id} type="button" role="tab" id={`compte-tab-${item.id}`} aria-selected={tab === item.id} aria-controls="compte-panel" tabIndex={tab === item.id ? 0 : -1}
                onClick={() => setTab(item.id)}
                onKeyDown={(event) => {
                  const move = event.key === "ArrowRight" ? 1 : event.key === "ArrowLeft" ? -1 : 0;
                  if (!move) return;
                  const next = TABS[(TABS.findIndex((x) => x.id === tab) + move + TABS.length) % TABS.length].id;
                  setTab(next);
                  document.getElementById(`compte-tab-${next}`)?.focus();
                }}
              >
                {item.label}
              </button>
            ))}
          </div>
          <div role="tabpanel" id="compte-panel" aria-labelledby={`compte-tab-${tab}`}>
            {tab === "creer" ? <SignUpForm supabase={supabase} /> : <SignInForm supabase={supabase} />}
          </div>
        </>
      )}
    </div>
  );
}
