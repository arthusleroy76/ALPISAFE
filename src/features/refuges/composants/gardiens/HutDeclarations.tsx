"use client";

import { useCallback, useEffect, useId, useRef, useState, type ReactNode } from "react";
import { DeclareForm } from "./DeclareForm";
import { watchDay } from "@/features/refuges/composants/watch-day";
import { confirmDeclaration, declare, ownDeclarations, sheetDeclarations, withdrawDeclaration } from "@/features/refuges/donnees/declarations";
import { SERVICE_FIELDS, STATE_VALUES, type StateField } from "@/features/refuges/logique/catalogue/claims";
import {
  choicesFor,
  conflicts,
  reconfirmAfter,
  upcoming,
  type DeclarationOutcome,
  type DeclaredField,
  type DeclaredStatus,
  type Draft,
  type OwnDeclaration,
} from "@/features/refuges/logique/declarations";
import { currentByField, directDraft, foldCount, mergeDeclarations, needsConfirmation, replacedBy, replacesPresence, type Current, type GuardedHut } from "@/features/refuges/logique/guardian";
import { parisDay } from "@/features/refuges/logique/paris-day";
import { declarationErrors, declaredDay, declaredFields, declaredPeriod, declaredRoles, declaredValue } from "@/shared/i18n/fr-refuges-declarations";
import { gardien as t } from "@/shared/i18n/fr-refuges-gardien";
import { Fold } from "@/ui/composants/Fold";

const STATES = Object.keys(STATE_VALUES) as StateField[];
const TEXTS: DeclaredField[] = ["restrictions", "information"];
/** Repliés au départ : on les touche moins souvent que les états et les annonces. */
const FOLDS: Array<{ title: string; fields: readonly DeclaredField[] }> = [
  { title: t.groups.services, fields: ["eau", ...SERVICE_FIELDS] },
  { title: t.groups.capacity, fields: ["capacite", "capaciteHiver"] },
];

/** Là où un message s'affiche et où le clavier revient : un champ, les périodes à venir ou les propositions. */
type Zone = DeclaredField | "avenir" | "attente";
type Result = { outcome: DeclarationOutcome; done: string; error?: string; warn?: boolean };
type Conflict = { draft: Draft; closures: OwnDeclaration[]; replaced: OwnDeclaration[] };

type Props = {
  hut: GuardedHut;
  name: string;
  /** Ce qui distingue ce refuge d'un autre du même nom. */
  place: string;
  /** La base refuse : le droit est-il perdu (`null`), réduit, ou illisible ? */
  onRefused: (structure: string) => Promise<GuardedHut | null | "failed">;
  onDone: () => void;
};

export function HutDeclarations({ hut, name, place, onRefused, onDone }: Props) {
  const { structure, target, directPublication: direct } = hut;
  const sources = hut.sources.join(",");
  const others = hut.others.join(",");
  const elsewhere = (item: OwnDeclaration) => !hut.sources.includes(item.structure);
  const canPublish = (item: OwnDeclaration) => hut.directs.includes(item.structure);
  const [today, setToday] = useState(() => parisDay());
  const [declarations, setDeclarations] = useState<OwnDeclaration[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [sending, setSending] = useState(false);
  const [message, setMessage] = useState<{ zone: Zone; text: string; warn: boolean } | null>(null);
  const [form, setForm] = useState<DeclaredField | null>(null);
  const [unfolded, setUnfolded] = useState<string[]>([]);
  const [conflict, setConflict] = useState<Conflict | null>(null);
  const [focus, setFocus] = useState<{ zone: Zone; element: Element | null } | null>(null);
  const inFlight = useRef(false);
  const opener = useRef<HTMLElement | null>(null);
  const root = useRef<HTMLDivElement>(null);
  const title = useRef<HTMLHeadingElement>(null);
  /** Les identifiants à lire : une lecture partie avec d'autres ne dit plus rien. */
  const wanted = `${sources}|${others}`;
  const latest = useRef(wanted);
  /** Rang de la dernière lecture partie, puis rang et issue de la plus récente qui a répondu. */
  const started = useRef(0);
  const answered = useRef({ rank: 0, ok: false });
  // Un écran fermé (retour à la liste, autre refuge) ne commande plus son parent.
  const shown = useRef(false);
  useEffect(() => {
    shown.current = true;
    return () => {
      shown.current = false;
    };
  }, []);
  const lostRight = useCallback(
    () => (shown.current ? onRefused(structure) : Promise.resolve(null)),
    [onRefused, structure],
  );
  useEffect(() => {
    latest.current = wanted;
  }, [wanted]);

  const read = useCallback(() => {
    const rank = ++started.current;
    const failure = () => ({ outcome: "panne" as const, declarations: [] });
    const ids = sources.split(",");
    const sheet = others ? [...ids, ...others.split(",")] : ids;
    return Promise.all([
      Promise.all(ids.map((id) => ownDeclarations(id).catch(failure))),
      // Fiches réunies : la lecture publique donne l'ordre commun et ce que publient les autres identifiants.
      sheet.length > 1 ? sheetDeclarations(sheet).catch(failure) : null,
    ])
      .then(async ([results, published]) => {
        // Identifiants dépassés : droit retiré sur une fiche réunie, ou catalogue arrivé depuis.
        if (latest.current !== wanted) return false;
        // Doublée par une lecture partie après elle, par exemple celle qui suit un envoi : l'écran garde la plus récente.
        if (rank < answered.current.rank) return answered.current.ok;
        if (results.some((result) => result.outcome === "non-habilite")) {
          const still = await lostRight();
          if (still === null || (still !== "failed" && still.sources.join(",") !== sources)) return false;
          if (rank < answered.current.rank) return answered.current.ok;
        }
        const ok = results.every((result) => result.outcome === "ok") && (published === null || published.outcome === "ok");
        answered.current = { rank, ok };
        setFailed(!ok);
        const own = results.flatMap((result) => result.declarations);
        if (ok) setDeclarations(published ? mergeDeclarations(own, published.declarations, ids) : own);
        return ok;
      });
  }, [sources, others, wanted, lostRight]);
  // Un geste relit avec les identifiants du moment, pas ceux d'avant son envoi.
  const reader = useRef(read);

  useEffect(() => {
    reader.current = read;
    void read();
  }, [read]);
  // Au retour sur l'onglet et au changement de jour : l'écran suit la date, la base est relue.
  useEffect(() => {
    const day = () => parisDay();
    return watchDay(day, () => {
      setToday(day());
      void read();
    });
  }, [read]);
  // Après l'affichage : les boutons bloqués pendant l'envoi sont de nouveau utilisables.
  useEffect(() => {
    if (!focus) return;
    const zone = root.current?.querySelector(`[data-zone="${focus.zone}"]`);
    const element = focus.element?.isConnected ? focus.element : zone;
    (element as HTMLElement | null | undefined)?.focus();
    // La réponse peut être loin sous le geste (deux textes longs) : elle vient à l'écran.
    zone?.querySelector("[data-retour]")?.scrollIntoView({ block: "nearest" });
  }, [focus]);

  /** Un geste à la fois ; la base est relue ensuite, et rien n'est annoncé avant sa réponse. */
  async function run(zone: Zone, refusal: string, work: () => Promise<Result>) {
    if (inFlight.current) return false;
    inFlight.current = true;
    const trigger = document.activeElement;
    setSending(true);
    setMessage(null);
    const { outcome, done, error, warn } = await work().catch((): Result => ({ outcome: "panne", done: "" }));
    if (!shown.current) return false;
    let text = outcome === "ok" ? done : error ?? declarationErrors[outcome];
    if (outcome === "non-habilite") {
      const still = await lostRight();
      if (still === null) return false;
      if (still === "failed") text = declarationErrors.panne;
      else {
        const demoted = hut.directs.some((id) => still.sources.includes(id) && !still.directs.includes(id));
        text = demoted ? t.directLost : refusal;
      }
    }
    await reader.current();
    if (!shown.current) return false;
    inFlight.current = false;
    setSending(false);
    setToday(parisDay());
    const ok = outcome === "ok";
    if (ok) onDone();
    setMessage({ zone, text, warn: warn ?? !ok });
    setFocus({ zone, element: ok ? null : trigger });
    return ok;
  }

  /** La nouvelle valeur d'abord, le retrait ensuite : une panne entre les deux laisse la fermeture affichée. */
  async function save(draft: Draft, closures: OwnDeclaration[]) {
    setConflict(null);
    const saved = await run(draft.field, t.targetRefused, async () => {
      const { outcome, pending } = await declare(target, draft);
      // Sans publication directe, la base plafonne les propositions du refuge, pas celles d'un champ.
      if (outcome !== "ok") return { outcome, done: "", error: outcome === "trop" && !direct ? t.tooManyWaiting : undefined };
      // Publication directe perdue en route : rien à retirer, rien n'est publié.
      if (pending && direct) {
        await lostRight();
        return { outcome, done: t.sentInstead(closures.length > 0), warn: true };
      }
      const value = declaredValue(draft.field, draft.value);
      for (const closure of closures) {
        const withdrawn = await withdrawDeclaration(closure.id).catch(() => "panne" as const);
        if (withdrawn !== "ok" && withdrawn !== "close") {
          return { outcome, done: t.notWithdrawn(draft.field === "ouverture", declarationErrors[withdrawn]), warn: true };
        }
      }
      const written = TEXTS.includes(draft.field);
      if (pending) return { outcome, done: written ? t.sentText : t.sent(value) };
      return { outcome, done: written ? t.savedText : t.saved(value) };
    });
    if (saved) setForm((open) => (open === draft.field ? null : open));
  }

  function submit(draft: Draft) {
    const closures = conflicts(declarations ?? [], draft);
    const replaced = replacedBy(draft, declarations ?? [], target);
    setMessage(null);
    if (!closures.length && !replaced.length) void save(draft, []);
    else if (direct && closures.every(canPublish) && replacesPresence(draft, closures, parisDay())) void save(draft, closures);
    else setConflict({ draft, closures, replaced });
  }

  const confirm = (item: OwnDeclaration, zone: Zone) =>
    run(zone, t.actRefused, async () => ({ outcome: await confirmDeclaration(item.id), done: t.confirmed(declaredFields[item.field].label) }));
  const withdraw = (item: OwnDeclaration, zone: Zone) =>
    run(zone, t.actRefused, async () => ({ outcome: await withdrawDeclaration(item.id), done: t.withdrawn(declaredFields[item.field].label) }));

  function openForm(field: DeclaredField, button: HTMLElement) {
    opener.current = button;
    setConflict(null);
    setForm(form === field ? null : field);
  }

  const messageFor = (zone: Zone) => (
    <div aria-live="polite">{message?.zone === zone && <p data-retour className={message.warn ? "notice notice-warn" : "notice"}>{message.text}</p>}</div>
  );

  const fields = declarations ? currentByField(declarations, today) : null;
  const coming = upcoming(declarations ?? [], today);
  const waiting = (declarations ?? []).filter((item) => item.state === "en_attente");

  const row = (field: DeclaredField) => (
    <Field
      key={field}
      field={field}
      current={fields?.get(field) ?? []}
      direct={direct}
      canPublish={canPublish}
      elsewhere={elsewhere}
      sending={sending}
      onChoice={(value) => submit(directDraft(field, value, parisDay()))}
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
          canPublish={canPublish}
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
  );

  return (
    <div ref={root}>
      <h2 ref={title} className="gardien-nom" tabIndex={-1}>{name}</h2>
      {place && <p className="gardien-meta">{place}</p>}
      <p className="gardien-meta">{t.role(hut.roles.map((role) => declaredRoles[role]).join(", "))}</p>
      <p className="gardien-meta">{t.publicNotice}</p>
      {!direct && <p className="notice">{t.validationNotice}</p>}

      <div className="gardien-releve" aria-live="polite">
        {failed && (
          <p className="notice notice-warn">
            {declarations ? t.declarationsStale : t.declarationsFailed}{" "}
            <button type="button" className="button button-quiet" data-tone="moyen" onClick={() => void read().then((ok) => ok && title.current?.focus())}>{t.retry}</button>
          </p>
        )}
        {!declarations && !failed && <p>{t.declarationsLoading}</p>}
      </div>

      {fields && (
        <>
          <h2>{t.today}</h2>
          {STATES.map(row)}
          <h2>{t.groups.texts}</h2>
          {TEXTS.map(row)}
          {FOLDS.map((group) => {
            // Un message ou une question ne reste jamais dans un bloc fermé.
            const attention = group.fields.some((field) => message?.zone === field || conflict?.draft.field === field);
            const open = attention || unfolded.includes(group.title);
            const { declared, stale } = foldCount(fields, group.fields);
            const toggle = () => {
              setUnfolded((titles) => (open ? titles.filter((title) => title !== group.title) : [...titles, group.title]));
              if (!open) return;
              setMessage((shown) => (shown && (group.fields as Zone[]).includes(shown.zone) ? null : shown));
              setConflict((asked) => (asked && group.fields.includes(asked.draft.field) ? null : asked));
            };
            return (
              <Fold key={group.title} title={group.title} hint={t.foldHint(declared, stale)} open={open} onToggle={toggle}>
                {group.fields.map(row)}
              </Fold>
            );
          })}

          <Periods zone="avenir" title={t.coming} empty={t.comingEmpty} items={coming} today={today} sending={sending} elsewhere={elsewhere}
            canConfirm={canPublish} onConfirm={(item) => void confirm(item, "avenir")}
            canWithdraw={canPublish} onWithdraw={(item) => void withdraw(item, "avenir")}>
            {messageFor("avenir")}
          </Periods>
          {(!direct || waiting.length > 0 || message?.zone === "attente") && (
            <Periods zone="attente" title={t.waiting} empty={t.waitingEmpty} items={waiting} today={today} sending={sending}
              canWithdraw={(item) => canPublish(item) || item.mine} onWithdraw={(item) => void withdraw(item, "attente")}>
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
  canPublish: (item: OwnDeclaration) => boolean;
  /** Publiée sous un identifiant de la fiche où le compte n'a pas de droit. */
  elsewhere: (item: OwnDeclaration) => boolean;
  sending: boolean;
  formOpen: boolean;
  onChoice: (value: string) => void;
  onForm: (button: HTMLElement) => void;
  onConfirm: (item: OwnDeclaration) => void;
  onWithdraw: (item: OwnDeclaration) => void;
  children: ReactNode;
};

const confirmedOn = (item: OwnDeclaration) => (item.confirmedOn !== item.declaredOn ? t.confirmedOn(declaredDay(item.confirmedOn)) : null);

/** « Déclaré le », la période si elle en dit plus, la reconfirmation faite et celle qui sera due. */
function dates(item: OwnDeclaration, status: DeclaredStatus) {
  const period = item.end !== null || item.start !== item.declaredOn ? declaredPeriod(item.start, item.end) : null;
  const last = reconfirmAfter(item);
  // Comme la fiche publique : rien si la période finit avant.
  const due = status === "actuel" && (item.end === null || last < item.end) ? t.reconfirmAfter(declaredDay(last)) : null;
  return [period, t.declaredOn(declaredDay(item.declaredOn)), confirmedOn(item), declaredRoles[item.role], due].filter(Boolean).join(" · ");
}

function Field({ field, current, direct, canPublish, elsewhere, sending, formOpen, onChoice, onForm, onConfirm, onWithdraw, children }: FieldProps) {
  const id = useId();
  const { label, values, help } = declaredFields[field];
  const choices = choicesFor(field);
  const free = field === "restrictions" || field === "information";

  return (
    <div className="gardien-champ" role="group" aria-labelledby={id} tabIndex={-1} data-zone={field}>
      <h3 id={id}>{label}</h3>
      {current.length === 0 && <p className="gardien-meta">{t.nothing}</p>}
      {current.map(({ declaration, status }) => (
        <div key={declaration.id} className="gardien-valeur">
          <p className="gardien-dit" id={`${id}-${declaration.id}`}>{declaredValue(field, declaration.value)}</p>
          <p className="gardien-meta" id={`${id}-${declaration.id}-dates`}><b>{t.status[status]}</b> · {dates(declaration, status)}</p>
          {elsewhere(declaration) && <p className="gardien-meta">{t.otherSheet}</p>}
          {canPublish(declaration) && (
            <Gestes item={declaration} describedBy={`${id}-${declaration.id} ${id}-${declaration.id}-dates`} sending={sending} onWithdraw={onWithdraw}>
              <Still item={declaration} describedBy={`${id}-${declaration.id} ${id}-${declaration.id}-dates`} sending={sending} onConfirm={onConfirm} />
            </Gestes>
          )}
        </div>
      ))}
      {(help || !direct) && <p className="gardien-meta">{[help, direct ? null : t.validationShort].filter(Boolean).join(" ")}</p>}
      <div className="gardien-gestes">
        {choices?.map((choice) => (
          <button key={choice} type="button" className="button" disabled={sending} onClick={() => onChoice(choice)}>{values[choice]}</button>
        ))}
        <button type="button" className={choices ? "button button-quiet" : "button"} data-tone={!choices && free ? "valide" : undefined} aria-expanded={formOpen} disabled={sending} onClick={(event) => onForm(event.currentTarget)}>
          {choices ? t.dated : free ? t.add : t.enter}
        </button>
      </div>
      {children}
    </div>
  );
}

function Still({ item, describedBy, sending, onConfirm }: { item: OwnDeclaration; describedBy: string; sending: boolean; onConfirm: (item: OwnDeclaration) => void }) {
  return <button type="button" className="button button-quiet" data-tone="valide" aria-describedby={describedBy} disabled={sending} onClick={() => onConfirm(item)}>{t.still}</button>;
}

type GestesProps = {
  item: OwnDeclaration;
  describedBy: string;
  sending: boolean;
  onWithdraw: (item: OwnDeclaration) => void;
  children?: ReactNode;
};

/** « Retirer » et ce qui l'accompagne. Une annonce qui avertit se retire en deux temps, sur place. */
function Gestes({ item, describedBy, sending, onWithdraw, children }: GestesProps) {
  const [asking, setAsking] = useState(false);
  const cancel = useRef<HTMLButtonElement>(null);
  const withdraw = useRef<HTMLButtonElement>(null);
  const cancelled = useRef(false);
  useEffect(() => {
    if (asking) cancel.current?.focus();
    else if (cancelled.current) withdraw.current?.focus();
    cancelled.current = false;
  }, [asking]);

  return (
    <div className="gardien-gestes">
      {children}
      {asking ? (
        <>
          {/* « Annuler » prend la place de « Retirer » : un double toucher ne retire rien. */}
          <button ref={cancel} type="button" className="button button-quiet" data-tone="danger" onClick={() => { cancelled.current = true; setAsking(false); }}>{t.cancel}</button>
          <button type="button" className="button button-primary" data-tone="danger" aria-describedby={describedBy} disabled={sending} onClick={() => onWithdraw(item)}>{t.withdrawConfirm}</button>
        </>
      ) : (
        <button ref={withdraw} type="button" className="button button-quiet" data-tone="danger" aria-describedby={describedBy} disabled={sending}
          onClick={() => (needsConfirmation(item) ? setAsking(true) : onWithdraw(item))}>{t.withdraw}</button>
      )}
    </div>
  );
}

type QuestionProps = {
  conflict: Conflict;
  today: string;
  direct: boolean;
  canPublish: (item: OwnDeclaration) => boolean;
  sending: boolean;
  onSave: (withdraw: OwnDeclaration[]) => void;
  onCancel: () => void;
};

const inSentence = (start: string, end: string | null) => declaredPeriod(start, end).replace(/^./, (first) => first.toLowerCase());

/** Une fermeture datée chevauche la saisie : rien ne part avant la réponse. */
function ConflictQuestion({ conflict, today, direct, canPublish, sending, onSave, onCancel }: QuestionProps) {
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => box.current?.focus(), [conflict]);
  const text = useId();
  const { draft, closures, replaced } = conflict;
  const others = closures.filter((closure) => !replaced.includes(closure));
  const removable = others.filter(canPublish);
  const opening = draft.field === "ouverture";
  const said = (value: string, start: string, end: string | null) =>
    `« ${declaredValue(draft.field, value)} » ${end === null ? t.noEnd(start <= today, declaredDay(start)) : inSentence(start, end)}`;

  return (
    <div ref={box} tabIndex={-1} role="group" aria-label={t.question} aria-describedby={text} className="notice notice-warn gardien-question">
      <div id={text}>
        {replaced.map((closure) => (
          <p key={closure.id}>{t.replaces(direct, said(closure.value, closure.start, closure.end), said(draft.value, draft.start, draft.end))}</p>
        ))}
        {others.map((closure) => {
          const value = declaredValue(closure.field, closure.value);
          return (
            <p key={closure.id}>
              {closure.start <= today
                ? t.conflictStarted(opening, declaredDay(closure.end!), value)
                : t.conflictComing(opening, inSentence(closure.start, closure.end), value)}
              {direct && !canPublish(closure) && ` ${t.otherSheetConflict}`}
            </p>
          );
        })}
        {!direct && others.length > 0 && <p>{t.proposeWarning(opening)}</p>}
        {direct && removable.length > 0 && <p>{replaced.length ? t.otherWarning(opening) : t.keepWarning(opening)}</p>}
      </div>
      <div className="gardien-gestes">
        {direct && removable.length > 0 && (
          <button type="button" className="button" data-tone="danger" disabled={sending} onClick={() => onSave(removable)}>{(replaced.length ? t.withdrawOthers : t.withdrawAndSave)(removable.length > 1)}</button>
        )}
        <button type="button" className="button" data-tone={direct && replaced.length ? "moyen" : "valide"} disabled={sending} onClick={() => onSave([])}>
          {!direct ? t.proposeAnyway : replaced.length ? t.replaceAndSave : t.keepBoth}
        </button>
        <button type="button" className="button button-quiet" data-tone="danger" onClick={onCancel}>{t.cancel}</button>
      </div>
    </div>
  );
}

type PeriodsProps = {
  zone: Zone;
  title: string;
  empty: string;
  items: OwnDeclaration[];
  today: string;
  sending: boolean;
  /** Absents sous « En attente » : la base ne reconfirme que le publié. */
  canConfirm?: (item: OwnDeclaration) => boolean;
  onConfirm?: (item: OwnDeclaration) => void;
  elsewhere?: (item: OwnDeclaration) => boolean;
  canWithdraw: (item: OwnDeclaration) => boolean;
  onWithdraw: (item: OwnDeclaration) => void;
  children: ReactNode;
};

function Periods({ zone, title, empty, items, today, sending, canConfirm, onConfirm, elsewhere, canWithdraw, onWithdraw, children }: PeriodsProps) {
  const id = useId();
  return (
    <div className="gardien-periodes" role="group" aria-labelledby={id} tabIndex={-1} data-zone={zone}>
      <h2 id={id}>{title}</h2>
      {items.length === 0 && <p className="gardien-meta">{empty}</p>}
      {items.map((item) => (
        <div key={item.id} className="gardien-valeur">
          <p className="gardien-dit" id={`${id}-${item.id}`}>{declaredFields[item.field].label} : {declaredValue(item.field, item.value)}</p>
          <p className="gardien-meta" id={`${id}-${item.id}-dates`}>
            {[declaredPeriod(item.start, item.end), t.declaredOn(declaredDay(item.declaredOn)), confirmedOn(item), declaredRoles[item.role]].filter(Boolean).join(" · ")}
            {item.state === "publiee" && today > reconfirmAfter(item) && ` · ${t.unconfirmed}`}
          </p>
          {elsewhere?.(item) && <p className="gardien-meta">{t.otherSheet}</p>}
          {canWithdraw(item) && (
            <Gestes item={item} describedBy={`${id}-${item.id} ${id}-${item.id}-dates`} sending={sending} onWithdraw={onWithdraw}>
              {onConfirm && canConfirm?.(item) && <Still item={item} describedBy={`${id}-${item.id} ${id}-${item.id}-dates`} sending={sending} onConfirm={onConfirm} />}
            </Gestes>
          )}
        </div>
      ))}
      {children}
    </div>
  );
}
