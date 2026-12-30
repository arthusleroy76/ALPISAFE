"use client";

import { useCallback, useEffect, useId, useRef, useState, type FormEvent } from "react";
import { StructureSearch } from "@/features/refuges/composants/StructureSearch";
import { cancelRequest, ownRequests, REQUESTABLE_ROLES, requestAttachment, type AttachmentRequest, type RequestableRole } from "@/features/refuges/donnees/declarations";
import type { Point } from "@/features/refuges/logique/catalogue/points";
import { isAcceptableText, type DeclarationOutcome } from "@/features/refuges/logique/declarations";
import { declarationErrors, declaredDay, declaredRoles } from "@/shared/i18n/fr-refuges-declarations";
import { gardien as t } from "@/shared/i18n/fr-refuges-gardien";

const a = t.attach;

type Catalogue = {
  status: "loading" | "failed" | "ok";
  points: Point[];
  describe: (structure: string) => { name: string; place: string };
  retry: () => void;
};

type Rights = {
  /** Le compte a-t-il déjà ce rôle sur ce refuge, fiches réunies comprises ? */
  holds: (structure: string, role: RequestableRole) => boolean;
  refresh: () => void;
};

type Send = (write: () => Promise<DeclarationOutcome>, done: string) => Promise<boolean>;

/** La demande de rattachement d'un refuge et le suivi des demandes du compte. */
export function AttachRequests({ email, folded, catalogue, rights }: { email: string; folded: boolean; catalogue: Catalogue; rights: Rights }) {
  const [requests, setRequests] = useState<AttachmentRequest[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [open, setOpen] = useState(false);
  const [sending, setSending] = useState(false);
  const [message, setMessage] = useState<{ text: string; warn: boolean } | null>(null);
  const zone = useRef<HTMLDivElement>(null);
  const title = useRef<HTMLHeadingElement>(null);
  const busy = useRef(false);
  const retried = useRef(false);
  const screen = useRef({ folded, rights });
  useEffect(() => {
    screen.current = { folded, rights };
  });
  const body = useId();
  const heading = useId();

  const read = useCallback(
    () => ownRequests()
      .catch(() => ({ outcome: "panne" as const, requests: [] }))
      .then(({ outcome, requests }) => {
        setFailed(outcome !== "ok");
        if (outcome !== "ok") return false;
        setRequests(requests);
        // Une demande acceptée depuis l'ouverture : le droit est relu, sans refermer le formulaire en cours.
        const { folded, rights } = screen.current;
        if (requests.some((request) => request.state === "acceptee" && !rights.holds(request.structure, request.role))) {
          if (!folded) setOpen(true);
          rights.refresh();
        }
        return true;
      }),
    [],
  );
  useEffect(() => {
    void read();
  }, [read]);
  useEffect(() => {
    if (message) zone.current?.focus();
  }, [message]);
  // Après « Réessayer », le bouton n'existe plus. Liste vide : pas de titre « Mes demandes ».
  useEffect(() => {
    if (!retried.current || failed || !requests) return;
    retried.current = false;
    const target = title.current ?? document.querySelector<HTMLElement>("h1");
    if (!target) return;
    target.tabIndex = -1;
    target.focus();
  });

  /** Un geste à la fois ; la liste est relue avant de dire ce qui s'est passé. */
  const send: Send = async (write, done) => {
    if (busy.current) return false;
    busy.current = true;
    setSending(true);
    setMessage(null);
    const outcome = await write().catch((): DeclarationOutcome => "panne");
    await read();
    busy.current = false;
    setSending(false);
    setMessage(outcome === "ok" ? { text: done, warn: false } : { text: declarationErrors[outcome], warn: true });
    return outcome === "ok";
  };

  const shown = !folded || open;
  return (
    <div className="gardien-demandes">
      {folded && (
        <button type="button" className="button" aria-expanded={open} aria-controls={body} onClick={() => setOpen(!open)}>{a.another}</button>
      )}
      <div id={body} hidden={!shown}>
        {shown && <RequestForm email={email} titled={!folded} catalogue={catalogue} holds={rights.holds} sending={sending} send={send} clear={() => setMessage(null)} />}
      </div>
      <div ref={zone} role="status" tabIndex={-1} data-retour>
        {message && <p className={message.warn ? "notice notice-warn" : "notice"}>{message.text}</p>}
      </div>
      {failed && (
        <div>
          <p role="alert">{a.loadFailed}</p>
          <button type="button" className="button" data-tone="moyen" onClick={() => { retried.current = true; void read(); }}>{t.retry}</button>
        </div>
      )}
      {!requests && !failed && <p className="gardien-meta" aria-live="polite">{a.loading}</p>}
      {requests && requests.length > 0 && (
        <section aria-labelledby={heading}>
          <h2 id={heading} ref={title} tabIndex={-1}>{a.mine}</h2>
          <ul className="gardien-liste">
            {requests.map((request) => (
              <Request key={request.id} request={request} {...catalogue.describe(request.structure)} sending={sending}
                onCancel={() => void send(() => cancelRequest(request.id), a.cancelled)} />
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}

function RequestForm({ email, titled, catalogue, holds, sending, send, clear }: {
  email: string;
  titled: boolean;
  catalogue: Catalogue;
  holds: Rights["holds"];
  sending: boolean;
  send: Send;
  clear: () => void;
}) {
  const [structure, setStructure] = useState<string | null>(null);
  const [role, setRole] = useState<RequestableRole | null>(null);
  const [text, setText] = useState("");
  const [error, setError] = useState<string | null>(null);
  /** Remonte la recherche après un envoi : elle annonçait encore le refuge choisi. */
  const [sentCount, setSentCount] = useState(0);
  const id = useId();

  if (catalogue.status === "failed") {
    return (
      <div>
        <p role="alert">{a.catalogueFailed}</p>
        <button type="button" className="button" data-tone="moyen" onClick={catalogue.retry}>{t.retry}</button>
      </div>
    );
  }

  const full = (known: string) => Object.values(catalogue.describe(known)).filter(Boolean).join(", ");
  const edit = <T,>(set: (next: T) => void) => (next: T) => {
    set(next);
    setError(null);
  };

  async function submit(event: FormEvent) {
    event.preventDefault();
    const form = event.currentTarget as HTMLFormElement;
    const refuse = (reason: string, field: string) => {
      setError(reason);
      form.querySelector<HTMLElement>(field)?.focus();
    };
    const message = text.trim();
    clear();
    if (!structure) return refuse(a.noStructure, "input[type=search]");
    if (!role) return refuse(a.noRole, "input[type=radio]");
    if (holds(structure, role)) return refuse(declarationErrors["deja-habilite"], "input[type=radio]:checked");
    if (message && !isAcceptableText(message)) return refuse(a.badMessage, "textarea");
    setError(null);
    if (!(await send(() => requestAttachment(structure, role, message || null), a.sent))) return;
    setStructure(null);
    setRole(null);
    setText("");
    setSentCount((count) => count + 1);
  }

  return (
    <form className="gardien-form" aria-label={a.title} noValidate onSubmit={submit}>
      {titled && <h2>{a.title}</h2>}
      {catalogue.status === "loading" && <p className="gardien-meta" aria-live="polite">{a.catalogueLoading}</p>}
      <StructureSearch
        key={sentCount}
        catalogue={{
          ready: catalogue.status === "ok",
          points: catalogue.points,
          name: (known) => catalogue.describe(known).name,
          where: (known) => catalogue.describe(known).place,
          full,
        }}
        label={a.search} action={a.choose} onPick={edit(setStructure)} texts={t.search} fieldClass="compte-field"
      />
      {structure && <p><b>{a.chosen(full(structure))}</b></p>}
      <fieldset className="gardien-choix">
        <legend>{a.role}</legend>
        {REQUESTABLE_ROLES.map((known) => (
          <label key={known}>
            <input type="radio" name={id} checked={role === known} onChange={() => edit(setRole)(known)} />
            {declaredRoles[known]}
          </label>
        ))}
      </fieldset>
      <label className="compte-field">
        <span>{a.message}</span>
        <textarea rows={3} maxLength={500} value={text} aria-describedby={`${id}-help`} onChange={(event) => edit(setText)(event.target.value)} />
      </label>
      <p className="gardien-meta" id={`${id}-help`}>{a.messageHelp}</p>
      <p className="gardien-meta">{a.seen(email)}</p>
      <div aria-live="polite">{error && <p className="notice notice-warn">{error}</p>}</div>
      <div className="gardien-gestes">
        <button type="submit" className="button button-primary" data-tone="valide" disabled={sending}>{sending ? a.sending : a.send}</button>
      </div>
    </form>
  );
}

function Request({ request, name, place, sending, onCancel }: {
  request: AttachmentRequest;
  name: string;
  place: string;
  sending: boolean;
  onCancel: () => void;
}) {
  const [asking, setAsking] = useState(false);
  const keep = useRef<HTMLButtonElement>(null);
  const opener = useRef<HTMLButtonElement>(null);
  const kept = useRef(false);
  const title = useId();
  useEffect(() => {
    if (asking) keep.current?.focus();
    else if (kept.current) opener.current?.focus();
    kept.current = false;
  }, [asking]);

  const answered = request.processedOn && (request.state === "annulee" ? a.cancelledOn : a.answeredOn)(declaredDay(request.processedOn));
  return (
    <li className="gardien-demande">
      <p id={title}><b>{name}</b></p>
      {place && <p className="gardien-meta">{place}</p>}
      <p className="gardien-meta">
        <b>{a.states[request.state]}</b> · {[declaredRoles[request.role], a.requestedOn(declaredDay(request.requestedOn)), answered].filter(Boolean).join(" · ")}
      </p>
      {request.reason && <p>{a.reason(request.reason)}</p>}
      {request.state === "en_attente" && (
        <div className="gardien-gestes">
          {asking ? (
            <>
              {/* « Garder » prend la place d'« Annuler la demande » : un double toucher n'annule rien. */}
              <button ref={keep} type="button" className="button button-quiet" data-tone="valide" onClick={() => { kept.current = true; setAsking(false); }}>{a.keep}</button>
              <button type="button" className="button button-primary" data-tone="danger" aria-describedby={title} disabled={sending} onClick={onCancel}>{a.confirmCancel}</button>
            </>
          ) : (
            <button ref={opener} type="button" className="button button-quiet" data-tone="danger" aria-describedby={title} disabled={sending} onClick={() => setAsking(true)}>{a.cancelRequest}</button>
          )}
        </div>
      )}
    </li>
  );
}
