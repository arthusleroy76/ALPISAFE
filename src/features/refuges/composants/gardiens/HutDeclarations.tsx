"use client";

import { useCallback, useEffect, useId, useRef, useState, type ReactNode } from "react";
import { DeclareForm } from "./DeclareForm";
import { confirmDeclaration, declare, ownDeclarations, withdrawDeclaration } from "@/features/refuges/donnees/declarations";
import { SERVICE_FIELDS, STATE_VALUES, type StateField } from "@/features/refuges/logique/catalogue/claims";
import {
  choicesFor,
  conflicts,
  upcoming,
  type DeclarationOutcome,
  type DeclaredField,
  type Draft,
  type OwnDeclaration,
} from "@/features/refuges/logique/declarations";
import { currentByField, directDraft, parisDay, type Current, type GuardedHut } from "@/features/refuges/logique/guardian";
import { declarationErrors, declaredDay, declaredFields, declaredPeriod, declaredRoles, declaredValue } from "@/shared/i18n/fr-refuges-declarations";
import { gardien as t } from "@/shared/i18n/fr-refuges-gardien";

const STATES = Object.keys(STATE_VALUES) as StateField[];
const GROUPS: Array<{ title: string; fields: readonly DeclaredField[] }> = [
  { title: t.groups.state, fields: STATES },
  { title: t.groups.services, fields: ["eau", ...SERVICE_FIELDS] },
  { title: t.groups.capacity, fields: ["capacite", "capaciteHiver"] },
  { title: t.groups.texts, fields: ["restrictions", "information"] },
];

/** Là où un message s'affiche et où le clavier revient : un champ, les périodes à venir ou les propositions. */
type Zone = DeclaredField | "avenir" | "attente";
type Result = { outcome: DeclarationOutcome; done: string };
type Conflict = { draft: Draft; closures: OwnDeclaration[] };

type Props = { hut: GuardedHut; name: string; takeFocus: boolean; onLost: () => void };

export function HutDeclarations({ hut, name, takeFocus, onLost }: Props) {
  const { structure, directPublication: direct } = hut;
  const today = parisDay(new Date());
  const [declarations, setDeclarations] = useState<OwnDeclaration[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [sending, setSending] = useState(false);
  const [message, setMessage] = useState<{ zone: Zone; text: string; warn: boolean } | null>(null);
  const [form, setForm] = useState<DeclaredField | null>(null);
  const [conflict, setConflict] = useState<Conflict | null>(null);
  const [focus, setFocus] = useState<{ zone: Zone; element: Element | null } | null>(null);
  const inFlight = useRef(false);
  const opener = useRef<HTMLElement | null>(null);
  const root = useRef<HTMLDivElement>(null);
  const title = useRef<HTMLHeadingElement>(null);

  const read = useCallback(
    () =>
      ownDeclarations(structure)
        .catch(() => ({ outcome: "panne" as const, declarations: [] }))
        .then((result) => {
          if (result.outcome === "non-habilite") return onLost();
          setFailed(result.outcome !== "ok");
          if (result.outcome === "ok") setDeclarations(result.declarations);
        }),
    [structure, onLost],
  );

  useEffect(() => {
    void read();
  }, [read]);
  useEffect(() => {
    if (takeFocus) title.current?.focus();
  }, [takeFocus]);
  // Après l'affichage : les boutons bloqués pendant l'envoi sont de nouveau utilisables.
  useEffect(() => {
    if (!focus) return;
    const element = focus.element?.isConnected ? focus.element : root.current?.querySelector(`[data-zone="${focus.zone}"]`);
    (element as HTMLElement | null | undefined)?.focus();
  }, [focus]);

  /** Un geste à la fois ; la base est relue ensuite, et rien n'est annoncé avant sa réponse. */
  async function run(zone: Zone, work: () => Promise<Result>) {
    if (inFlight.current) return false;
    inFlight.current = true;
    const trigger = document.activeElement;
    setSending(true);
    setMessage(null);
    const { outcome, done } = await work().catch((): Result => ({ outcome: "panne", done: "" }));
    if (outcome === "non-habilite") {
      onLost();
      return false;
    }
    await read();
    inFlight.current = false;
    setSending(false);
    const ok = outcome === "ok";
    setMessage({ zone, text: ok ? done : declarationErrors[outcome], warn: !ok });
    setFocus({ zone, element: ok ? null : trigger });
    return ok;
  }

  /** La nouvelle valeur d'abord, le retrait ensuite : une panne entre les deux laisse la fermeture affichée. */
  async function save(draft: Draft, closures: OwnDeclaration[]) {
    setConflict(null);
    const saved = await run(draft.field, async () => {
      const { outcome, pending } = await declare(structure, draft);
      if (outcome !== "ok") return { outcome, done: "" };
      const value = declaredValue(draft.field, draft.value);
      for (const closure of closures) {
        const withdrawn = await withdrawDeclaration(closure.id).catch(() => "panne" as const);
        if (withdrawn !== "ok" && withdrawn !== "close") return { outcome, done: t.notWithdrawn(declarationErrors[withdrawn]) };
      }
      return { outcome, done: pending ? t.sent(value) : t.saved(value) };
    });
    if (saved) setForm(null);
  }

  function submit(draft: Draft) {
    const closures = conflicts(declarations ?? [], draft);
    setMessage(null);
    if (closures.length) setConflict({ draft, closures });
    else void save(draft, []);
  }

  const confirm = (item: OwnDeclaration, zone: Zone) =>
    run(zone, async () => ({ outcome: await confirmDeclaration(item.id), done: t.confirmed(declaredFields[item.field].label) }));
  const withdraw = (item: OwnDeclaration, zone: Zone) =>
    run(zone, async () => ({ outcome: await withdrawDeclaration(item.id), done: t.withdrawn(declaredFields[item.field].label) }));

  function openForm(field: DeclaredField, button: HTMLElement) {
    opener.current = button;
    setConflict(null);
    setForm(form === field ? null : field);
  }

  const messageFor = (zone: Zone) => (
    <div aria-live="polite">{message?.zone === zone && <p className={message.warn ? "notice notice-warn" : "notice"}>{message.text}</p>}</div>
  );

  const fields = declarations ? currentByField(declarations, today) : null;
  const coming = upcoming(declarations ?? [], today);
  const waiting = (declarations ?? []).filter((item) => item.state === "en_attente");

  return (
    <div ref={root}>
      <h2 ref={title} tabIndex={-1}>{name}</h2>
      <p className="gardien-meta">{t.role(hut.roles.map((role) => declaredRoles[role]).join(", "))}</p>
      <p className="gardien-meta">{t.publicNotice}</p>
      {!direct && <p className="notice">{t.validationNotice}</p>}

      <div aria-live="polite">
        {failed && (
          <p className="notice notice-warn">
            {declarations ? t.declarationsStale : t.declarationsFailed}{" "}
            <button type="button" className="button button-quiet" onClick={() => void read()}>{t.retry}</button>
          </p>
        )}
        {!declarations && !failed && <p>{t.declarationsLoading}</p>}
      </div>

      {fields && (
        <>
          <h3 className="gardien-jour">{t.today}</h3>
          {GROUPS.map((group) => (
            <section key={group.title} className="gardien-groupe" aria-label={group.title}>
              <p className="gardien-rubrique">{group.title}</p>
              {group.fields.map((field) => (
                <Field
                  key={field}
                  field={field}
                  current={fields.get(field) ?? []}
                  direct={direct}
                  sending={sending}
                  onChoice={(value) => submit(directDraft(field, value, today))}
                  onForm={(button) => openForm(field, button)}
                  formOpen={form === field}
                  onConfirm={(item) => void confirm(item, field)}
                  onWithdraw={(item) => void withdraw(item, field)}
                >
                  {form === field && (
                    <DeclareForm
                      field={field}
                      today={today}
                      direct={direct}
                      sending={sending}
                      onSubmit={submit}
                      onEdit={() => setConflict(null)}
                      onCancel={() => {
                        setForm(null);
                        setConflict(null);
                        opener.current?.focus();
                      }}
                    />
                  )}
                  {conflict?.draft.field === field && (
                    <ConflictQuestion
                      conflict={conflict}
                      today={today}
                      direct={direct}
                      sending={sending}
                      onSave={(closures) => void save(conflict.draft, closures)}
                      onCancel={() => {
                        setConflict(null);
                        setFocus({ zone: field, element: null });
                      }}
                    />
                  )}
                  {messageFor(field)}
                </Field>
              ))}
            </section>
          ))}

          <Periods zone="avenir" title={t.coming} empty={t.comingEmpty} items={coming} sending={sending}
            canWithdraw={() => direct} onWithdraw={(item) => void withdraw(item, "avenir")}>
            {messageFor("avenir")}
          </Periods>
          {(!direct || waiting.length > 0 || message?.zone === "attente") && (
            <Periods zone="attente" title={t.waiting} empty={t.waitingEmpty} items={waiting} sending={sending}
              canWithdraw={(item) => direct || item.mine} onWithdraw={(item) => void withdraw(item, "attente")}>
              {messageFor("attente")}
            </Periods>
          )}
        </>
      )}
    </div>
  );
}

type FieldProps = {
  field: DeclaredField;
  current: Current<OwnDeclaration>[];
  direct: boolean;
  sending: boolean;
  formOpen: boolean;
  onChoice: (value: string) => void;
  onForm: (button: HTMLElement) => void;
  onConfirm: (item: OwnDeclaration) => void;
  onWithdraw: (item: OwnDeclaration) => void;
  children: ReactNode;
};

/** « Déclaré le », la période si elle en dit plus, la reconfirmation. */
function dates(item: OwnDeclaration) {
  const period = item.end !== null || item.start !== item.declaredOn ? declaredPeriod(item.start, item.end) : null;
  const confirmed = item.confirmedOn !== item.declaredOn ? t.confirmedOn(declaredDay(item.confirmedOn)) : null;
  return [period, t.declaredOn(declaredDay(item.declaredOn)), confirmed, declaredRoles[item.role]].filter(Boolean).join(" · ");
}

function Field({ field, current, direct, sending, formOpen, onChoice, onForm, onConfirm, onWithdraw, children }: FieldProps) {
  const id = useId();
  const { label, values, help } = declaredFields[field];
  const choices = choicesFor(field);
  const free = field === "restrictions" || field === "information";

  return (
    <div className="gardien-champ" role="group" aria-labelledby={id} tabIndex={-1} data-zone={field}>
      <h4 id={id}>{label}</h4>
      {current.length === 0 && <p className="gardien-meta">{t.nothing}</p>}
      {current.map(({ declaration, status }) => (
        <div key={declaration.id} className="gardien-valeur">
          <p className="gardien-dit" id={`${id}-${declaration.id}`}>{declaredValue(field, declaration.value)}</p>
          <p className="gardien-meta"><b>{t.status[status]}</b> · {dates(declaration)}</p>
          {direct && (
            <div className="gardien-gestes">
              <button type="button" className="button button-quiet" aria-describedby={`${id}-${declaration.id}`} disabled={sending} onClick={() => onConfirm(declaration)}>{t.still}</button>
              <button type="button" className="button button-quiet" aria-describedby={`${id}-${declaration.id}`} disabled={sending} onClick={() => onWithdraw(declaration)}>{t.withdraw}</button>
            </div>
          )}
        </div>
      ))}
      <div className="gardien-gestes">
        {choices?.map((choice) => (
          <button key={choice} type="button" className="button" disabled={sending} onClick={() => onChoice(choice)}>{values[choice]}</button>
        ))}
        <button type="button" className={choices ? "button button-quiet" : "button"} aria-expanded={formOpen} disabled={sending} onClick={(event) => onForm(event.currentTarget)}>
          {choices ? t.dated : free ? t.add : t.enter}
        </button>
      </div>
      {(help || !direct) && <p className="gardien-meta">{[help, direct ? null : t.validationShort].filter(Boolean).join(" ")}</p>}
      {children}
    </div>
  );
}

type QuestionProps = {
  conflict: Conflict;
  today: string;
  direct: boolean;
  sending: boolean;
  onSave: (withdraw: OwnDeclaration[]) => void;
  onCancel: () => void;
};

/** Une fermeture datée chevauche la saisie : rien ne part avant la réponse. */
function ConflictQuestion({ conflict, today, direct, sending, onSave, onCancel }: QuestionProps) {
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => box.current?.focus(), [conflict]);
  return (
    <div ref={box} tabIndex={-1} className="notice notice-warn gardien-question">
      {conflict.closures.map((closure) => {
        const value = declaredValue(closure.field, closure.value);
        const period = declaredPeriod(closure.start, closure.end);
        return (
          <p key={closure.id}>
            {closure.start <= today ? t.conflictStarted(declaredDay(closure.end!), value) : t.conflictComing(period.charAt(0).toLowerCase() + period.slice(1), value)}
          </p>
        );
      })}
      <p>{direct ? t.keepWarning : t.proposeWarning}</p>
      <div className="gardien-gestes">
        {direct && <button type="button" className="button" disabled={sending} onClick={() => onSave(conflict.closures)}>{t.withdrawAndSave}</button>}
        <button type="button" className="button" disabled={sending} onClick={() => onSave([])}>{direct ? t.keepBoth : t.proposeAnyway}</button>
        <button type="button" className="button button-quiet" onClick={onCancel}>{t.cancel}</button>
      </div>
    </div>
  );
}

type PeriodsProps = {
  zone: Zone;
  title: string;
  empty: string;
  items: OwnDeclaration[];
  sending: boolean;
  canWithdraw: (item: OwnDeclaration) => boolean;
  onWithdraw: (item: OwnDeclaration) => void;
  children: ReactNode;
};

function Periods({ zone, title, empty, items, sending, canWithdraw, onWithdraw, children }: PeriodsProps) {
  const id = useId();
  return (
    <div className="gardien-periodes" role="group" aria-labelledby={id} tabIndex={-1} data-zone={zone}>
      <h3 id={id}>{title}</h3>
      {items.length === 0 && <p className="gardien-meta">{empty}</p>}
      {items.map((item) => (
        <div key={item.id} className="gardien-valeur">
          <p className="gardien-dit" id={`${id}-${item.id}`}>{declaredFields[item.field].label} : {declaredValue(item.field, item.value)}</p>
          <p className="gardien-meta">{declaredPeriod(item.start, item.end)} · {t.declaredOn(declaredDay(item.declaredOn))} · {declaredRoles[item.role]}</p>
          {canWithdraw(item) && (
            <button type="button" className="button button-quiet" aria-describedby={`${id}-${item.id}`} disabled={sending} onClick={() => onWithdraw(item)}>{t.withdraw}</button>
          )}
        </div>
      ))}
      {children}
    </div>
  );
}
