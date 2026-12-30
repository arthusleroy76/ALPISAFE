"use client";

import type { FormEvent } from "react";
import { useEffect, useRef, useState } from "react";
import { allHabilitations, grantHabilitations, revokeHabilitation, type AdminHabilitation } from "@/features/refuges/donnees/declarations";
import { ROLES, type Role } from "@/features/refuges/logique/declarations";
import { parisDay } from "@/features/refuges/logique/paris-day";
import { frAdministration as t } from "@/shared/i18n/fr-refuges-administration";
import { declarationErrors, declaredRoles } from "@/shared/i18n/fr-refuges-declarations";
import { Facts, ListState, Place, showConfirm, StructureSearch, useAnnounce, useLoad, type Catalogue, type PartProps } from "./common";

const g = t.grants;

export function HabilitationsPart(props: PartProps) {
  const { data, failed, reload } = useLoad(allHabilitations, props.lost);
  return (
    <>
      <GrantForm {...props} onReload={reload} />
      <List {...props} habilitations={data?.habilitations ?? null} failed={failed} reload={reload} />
    </>
  );
}

function GrantForm({ catalogue, sending, send, onReload }: PartProps & { onReload: () => Promise<void> }) {
  const [email, setEmail] = useState("");
  const [role, setRole] = useState<Role>("gardien");
  const [direct, setDirect] = useState(true);
  const [expiry, setExpiry] = useState("");
  const [structures, setStructures] = useState<string[]>([]);
  const [open, setOpen] = useState(false);
  const [reviewing, setReviewing] = useState(false);
  const { say, status } = useAnnounce();
  const summary = useRef<HTMLHeadingElement>(null);
  const form = useRef<HTMLFormElement>(null);
  const edited = useRef(false);
  const publishes = role !== "contributeur" && direct;
  const account = email.trim();

  useEffect(() => {
    if (reviewing) summary.current?.focus();
    else if (edited.current) form.current?.querySelector<HTMLInputElement>("input[type=email]")?.focus();
    edited.current = false;
  }, [reviewing]);

  function review(event: FormEvent) {
    event.preventDefault();
    if (structures.length === 0) return say(g.noStructure);
    if (structures.length > 50) return say(g.tooMany);
    if (expiry && expiry < parisDay()) return say(g.expiryPast);
    say("");
    setReviewing(true);
  }

  function grant() {
    const request = { email: account, role, structures, directPublication: publishes, expiresOn: expiry || null };
    say("");
    void send("grant", () => grantHabilitations(request), (outcome) => {
      if (outcome === "ok") {
        say(g.done(account, structures.length));
        setOpen(false);
        setReviewing(false);
        setEmail("");
        setStructures([]);
        setExpiry("");
      } else say(declarationErrors[outcome]);
      return onReload();
    });
  }

  return (
    <section className="radm-grant">
      {status}
      <h2 id="radm-grant-title">
        <button type="button" className="synthesis-toggle" aria-expanded={open} aria-controls="radm-grant-body" onClick={() => setOpen(!open)}>
          {g.formTitle}
        </button>
      </h2>
      <div id="radm-grant-body" className="radm-grant-body" hidden={!open}>
        <form ref={form} aria-labelledby="radm-grant-title" onSubmit={review} className="radm-form">
          <fieldset disabled={reviewing} hidden={reviewing}>
            <label className="radm-field">
              <span>{g.email}</span>
              <input type="email" required autoComplete="off" value={email} onChange={(e) => setEmail(e.target.value)} aria-describedby="radm-email-help" />
            </label>
            <p className="hint" id="radm-email-help">{g.emailHelp}</p>
            <label className="radm-field">
              <span>{t.role}</span>
              <select value={role} onChange={(e) => setRole(e.target.value as Role)}>
                {ROLES.map((value) => <option key={value} value={value}>{declaredRoles[value]}</option>)}
              </select>
            </label>
            <StructureSearch
              catalogue={catalogue} label={g.addStructure} action={g.add}
              onPick={(id) => setStructures((list) => (list.includes(id) ? list : [...list, id]))}
            />
            {structures.length > 0 && (
              <ul className="radm-chosen" aria-label={g.selected}>
                {structures.map((id) => (
                  <li key={id}>
                    <span><Place catalogue={catalogue} id={id} /></span>
                    <button type="button" className="button button-rond" data-tone="danger" aria-label={g.remove(catalogue.full(id))} onClick={() => {
                      setStructures((list) => list.filter((other) => other !== id));
                      form.current?.querySelector<HTMLInputElement>("input[type=search]")?.focus();
                    }}>×</button>
                  </li>
                ))}
              </ul>
            )}
            <label className="radm-check">
              <input type="checkbox" checked={publishes} disabled={role === "contributeur"} onChange={(e) => setDirect(e.target.checked)} />
              <span>{g.direct}</span>
            </label>
            <p className="hint">{role === "contributeur" ? g.contributor : g.directHelp}</p>
            <label className="radm-field">
              <span>{g.expiry}</span>
              <input type="date" min={parisDay()} value={expiry} onChange={(e) => setExpiry(e.target.value)} />
            </label>
            <button type="submit" className="button button-primary" data-tone="valide">{g.check}</button>
          </fieldset>
        </form>
        {reviewing && (
          <div role="group" aria-labelledby="radm-summary-title" className="radm-summary">
            <h3 id="radm-summary-title" ref={summary} tabIndex={-1}>{g.summaryTitle}</h3>
            <p>{g.summary(account, declaredRoles[role], structures.length)}</p>
            <ul>{structures.map((id) => <li key={id}><Place catalogue={catalogue} id={id} /></li>)}</ul>
            <p>{publishes ? g.directYes : g.directNo} {g.until(expiry || null)}</p>
            <p className="hint">{g.replaces}</p>
            <div className="radm-actions">
              <button type="button" className="button button-primary" data-tone="valide" disabled={sending !== null} onClick={grant}>{sending === "grant" ? g.sending : g.confirm}</button>
              <button type="button" className="button" data-tone="moyen" disabled={sending !== null} onClick={() => { edited.current = true; setReviewing(false); }}>{g.edit}</button>
            </div>
          </div>
        )}
      </div>
    </section>
  );
}

const plain = (value: string) => value.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();

function List({ catalogue, sending, send, habilitations, failed, reload }: PartProps & {
  habilitations: AdminHabilitation[] | null;
  failed: Parameters<typeof ListState>[0]["failed"];
  reload: () => Promise<void>;
}) {
  const [query, setQuery] = useState("");
  const { say, status } = useAnnounce();
  const wanted = plain(query.trim());
  const shown = habilitations?.filter((h) => !wanted || plain(`${h.email ?? ""} ${catalogue.name(h.structure)}`).includes(wanted));

  function revoke(item: AdminHabilitation, withdrawPublished: boolean) {
    const who = item.email ?? t.noAccount;
    say("");
    void send(item.id, () => revokeHabilitation(item.id, withdrawPublished), (outcome) => {
      say(outcome === "ok" ? g.revoked(who, catalogue.full(item.structure)) : declarationErrors[outcome]);
      return reload();
    });
  }

  return (
    <section aria-labelledby="radm-list-title">
      <h2 id="radm-list-title">{g.listTitle}</h2>
      <label className="radm-field">
        <span>{g.search}</span>
        <input type="search" autoComplete="off" value={query} onChange={(e) => setQuery(e.target.value)} />
      </label>
      {status}
      <ListState failed={failed} loading={!habilitations && !failed} onRetry={reload} />
      <div aria-live="polite">
        {habilitations?.length === 0 && <p>{g.empty}</p>}
        {habilitations && habilitations.length > 0 && shown?.length === 0 && <p>{g.noMatch}</p>}
      </div>
      {habilitations && habilitations.length >= 500 && <p className="hint">{g.capped}</p>}
      <ul className="radm-list">
        {shown?.map((item) => (
          <li key={item.id}>
            <Grant item={item} catalogue={catalogue} busy={sending !== null} onRevoke={revoke} />
          </li>
        ))}
      </ul>
    </section>
  );
}

function Grant({ item, catalogue, busy, onRevoke }: {
  item: AdminHabilitation;
  catalogue: Catalogue;
  busy: boolean;
  onRevoke: (item: AdminHabilitation, withdrawPublished: boolean) => void;
}) {
  const [asking, setAsking] = useState(false);
  const [withdraw, setWithdraw] = useState(false);
  const warning = useRef<HTMLParagraphElement>(null);
  const opener = useRef<HTMLButtonElement>(null);
  const cancelled = useRef(false);

  useEffect(() => {
    if (asking) showConfirm(warning.current);
    else if (cancelled.current) opener.current?.focus();
  }, [asking]);

  const expired = item.expiresOn !== null && item.expiresOn < parisDay();
  const title = `radm-grant-${item.id}`;
  return (
    <article aria-labelledby={title}>
      <h3 id={title}>{item.email ?? t.noAccount}</h3>
      <p className="radm-value"><b><Place catalogue={catalogue} id={item.structure} /></b></p>
      <Facts rows={[
        [t.role, declaredRoles[item.role]],
        [g.direct, item.directPublication ? t.yes : t.no],
        [t.validity, expired ? g.expired(item.expiresOn!) : g.until(item.expiresOn)],
      ]} />
      {item.grantedOn && <p className="hint">{g.grantedOn(item.grantedOn)}</p>}
      {asking ? (
        <div className="radm-confirm">
          <p className="notice notice-warn" id={`${title}-warning`} ref={warning} tabIndex={-1}>{g.revokeWarning(item.email, catalogue.full(item.structure))}</p>
          <label className="radm-check">
            <input type="checkbox" checked={withdraw} onChange={(e) => setWithdraw(e.target.checked)} />
            <span>{g.revokePublished}</span>
          </label>
          <div className="radm-actions">
            <button type="button" className="button button-primary" data-tone="danger" disabled={busy} aria-describedby={`${title}-warning`} onClick={() => onRevoke(item, withdraw)}>{g.revokeConfirm}</button>
            <button type="button" className="button" data-tone="danger" disabled={busy} aria-describedby={`${title}-warning`} onClick={() => { cancelled.current = true; setWithdraw(false); setAsking(false); }}>{g.cancel}</button>
          </div>
        </div>
      ) : (
        <button ref={opener} type="button" className="button" data-tone="danger" onClick={() => setAsking(true)}>{g.revoke}</button>
      )}
    </article>
  );
}
