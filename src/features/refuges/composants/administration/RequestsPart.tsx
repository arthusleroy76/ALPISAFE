"use client";

import { useEffect, useRef, useState } from "react";
import { adminRequests, decideRequest, type AdminRequest, type RequestDecision } from "@/features/refuges/donnees/declarations";
import { isAcceptableText, type DeclarationOutcome } from "@/features/refuges/logique/declarations";
import { parisDay } from "@/features/refuges/logique/paris-day";
import { frAdministration as t } from "@/shared/i18n/fr-refuges-administration";
import { declarationErrors, declaredDay, declaredRoles } from "@/shared/i18n/fr-refuges-declarations";
import { Facts, ListState, Place, useAnnounce, useLoad, type Catalogue, type PartProps } from "./common";

const r = t.requests;

/** Ce que les mots communs diraient de travers ici. */
const REFUSALS: Partial<Record<DeclarationOutcome, string>> = {
  periode: t.grants.expiryPast,
  "deja-habilite": r.held,
  "compte-introuvable": r.unconfirmed,
};

export function RequestsPart({ catalogue, lost, sending, send }: PartProps) {
  const { data, failed, reload } = useLoad(adminRequests, lost);
  const { say, status } = useAnnounce();

  function decide(item: AdminRequest, accept: boolean, decision: Required<RequestDecision>) {
    const place = catalogue.full(item.structure);
    if (decision.reason && !isAcceptableText(decision.reason)) return say(t.pending.reasonRefused);
    if (decision.expiresOn && decision.expiresOn < parisDay()) return say(t.grants.expiryPast);
    say("");
    void send(item.id, () => decideRequest(item.id, accept, decision), (outcome) => {
      if (outcome === "ok") say(accept ? r.accepted(item.email ?? t.noAccount, place) : r.refused(place));
      else say(`${place} : ${REFUSALS[outcome] ?? declarationErrors[outcome]}`);
      return reload();
    });
  }

  const list = data?.requests;
  return (
    <>
      <p className="radm-lede">{r.reminder}</p>
      {status}
      <ListState failed={failed} loading={!data && !failed} onRetry={reload} />
      {list?.length === 0 && <p>{r.empty}</p>}
      {list && list.length >= 200 && <p className="hint">{t.capped(200)}</p>}
      <ul className="radm-list">
        {list?.map((item) => (
          <li key={item.id}>
            <Request item={item} catalogue={catalogue} busy={sending !== null} sending={sending === item.id} onDecide={decide} />
          </li>
        ))}
      </ul>
    </>
  );
}

function Request({ item, catalogue, busy, sending, onDecide }: {
  item: AdminRequest;
  catalogue: Catalogue;
  busy: boolean;
  /** L'envoi en cours est celui de cette demande. */
  sending: boolean;
  onDecide: (item: AdminRequest, accept: boolean, decision: Required<RequestDecision>) => void;
}) {
  const [direct, setDirect] = useState(false);
  const [expiry, setExpiry] = useState("");
  const [reason, setReason] = useState("");
  const [reviewing, setReviewing] = useState(false);
  const summary = useRef<HTMLHeadingElement>(null);
  const accept = useRef<HTMLButtonElement>(null);
  const edited = useRef(false);
  const title = `radm-request-${item.id}`;
  const held = item.current?.role === item.role;
  const inPlace = item.current &&
    `${declaredRoles[item.current.role]}. ${item.current.directPublication ? t.grants.directYes : r.directNo} ${t.grants.until(item.current.expiresOn)}`;

  useEffect(() => {
    if (reviewing) summary.current?.focus();
    else if (edited.current) accept.current?.focus();
    edited.current = false;
  }, [reviewing]);

  const decision = (accepted: boolean) =>
    ({ directPublication: accepted && direct, expiresOn: accepted && expiry ? expiry : null, reason: reason.trim() });

  /** Ce qui serait refusé se dit avant le résumé. */
  function review() {
    const chosen = decision(true);
    if ((chosen.reason && !isAcceptableText(chosen.reason)) || (expiry && expiry < parisDay())) onDecide(item, true, chosen);
    else setReviewing(true);
  }

  return (
    <article aria-labelledby={title}>
      <h2 id={title}><Place catalogue={catalogue} id={item.structure} /></h2>
      <Facts rows={[
        [t.account, item.email ?? t.noAccount],
        [r.wanted, declaredRoles[item.role]],
        [r.requestedOn, declaredDay(item.requestedOn)],
      ]} />
      {inPlace && <p className="notice">{held ? r.sameRole(inPlace) : r.inPlace(inPlace)}</p>}
      {item.message ? (
        <figure className="radm-quote">
          <figcaption className="hint">{r.message}</figcaption>
          <blockquote>{item.message}</blockquote>
        </figure>
      ) : <p className="hint">{r.noMessage}</p>}
      {!catalogue.ready && <p className={catalogue.failed ? "notice notice-warn" : "hint"}>{catalogue.failed ? r.noCatalogue : t.loading}</p>}
      {reviewing ? (
        <div role="group" aria-labelledby={`${title}-summary`} className="radm-summary">
          <h3 id={`${title}-summary`} ref={summary} tabIndex={-1}>{r.summaryTitle}</h3>
          <p>{r.summary(item.email ?? t.noAccount, declaredRoles[item.role])}</p>
          <p><b>{catalogue.full(item.structure)}</b></p>
          <p>{direct ? t.grants.directYes : t.grants.directNo} {t.grants.until(expiry || null)}</p>
          {inPlace && !held && <p>{r.replaces(inPlace)}</p>}
          {reason.trim() && <p>{r.reason(reason.trim())}</p>}
          <div className="radm-actions">
            <button type="button" className="button button-primary" data-tone="valide" disabled={busy || held} onClick={() => { summary.current?.focus(); onDecide(item, true, decision(true)); }}>{sending ? t.grants.sending : r.confirm}</button>
            <button type="button" className="button" data-tone="moyen" disabled={busy} onClick={() => { edited.current = true; setReviewing(false); }}>{t.grants.edit}</button>
          </div>
        </div>
      ) : (
        <>
          <label className="radm-check">
            <input type="checkbox" checked={direct} onChange={(event) => setDirect(event.target.checked)} />
            <span>{t.grants.direct}</span>
          </label>
          <p className="hint">{t.grants.directHelp}</p>
          <label className="radm-field">
            <span>{t.grants.expiry}</span>
            <input type="date" min={parisDay()} value={expiry} onChange={(event) => setExpiry(event.target.value)} />
          </label>
          <label className="radm-field">
            <span>{t.pending.reason}</span>
            <input type="text" maxLength={500} value={reason} onChange={(event) => setReason(event.target.value)} aria-describedby={`${title}-help`} />
          </label>
          <p className="hint" id={`${title}-help`}>{r.reasonHelp}</p>
          <div className="radm-actions">
            <button ref={accept} type="button" className="button button-primary" data-tone="valide" disabled={busy || held || !catalogue.ready} onClick={review}>{t.pending.accept}</button>
            <button type="button" className="button" data-tone="danger" disabled={busy} onClick={() => onDecide(item, false, decision(false))}>{t.pending.refuse}</button>
          </div>
        </>
      )}
    </article>
  );
}
