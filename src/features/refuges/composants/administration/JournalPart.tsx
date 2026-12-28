"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { adminJournal, type JournalLine } from "@/features/refuges/donnees/declarations";
import { DECLARED_FIELDS, ROLES, type DeclarationOutcome, type Role } from "@/features/refuges/logique/declarations";
import { frAdministration as t } from "@/shared/i18n/fr-refuges-administration";
import { declaredFields, declaredRoles, declaredValue } from "@/shared/i18n/fr-refuges-declarations";
import { Facts, ListState, Place, StructureSearch, type Catalogue, type PartProps } from "./common";

const j = t.journal;
const PAGE = 50;

/**
 * Les lignes d'un lieu sont rangées sous chacun de ses identifiants (fiches réunies) : on les lit tous et on les
 * réunit. Les numéros de ligne sont communs à tout le journal, la suite repart donc de la dernière ligne montrée.
 */
async function readPage(ids: Array<string | null>, before: number | null) {
  const answers = await Promise.all(ids.map((id) => adminJournal(id, before)));
  const outcome = answers.find((answer) => answer.outcome !== "ok")?.outcome ?? "ok";
  const merged = answers.flatMap((answer) => answer.lines).sort((a, b) => b.id - a.id);
  const more = merged.length > PAGE || answers.some((answer) => answer.lines.length === PAGE);
  return { outcome, lines: merged.slice(0, PAGE), more };
}

const moment = (at: string) =>
  new Date(at).toLocaleString("fr-FR", { day: "numeric", month: "long", year: "numeric", hour: "2-digit", minute: "2-digit", timeZone: "Europe/Paris" });

export function JournalPart({ catalogue, lost }: PartProps) {
  const [structure, setStructure] = useState<string | null>(null);
  return (
    <>
      <StructureSearch catalogue={catalogue} label={j.filter} action={j.see} onPick={setStructure} />
      {structure && (
        <div className="radm-filtered">
          <p>{j.filtered(catalogue.full(structure))}</p>
          <button type="button" className="button" onClick={(event) => {
            event.currentTarget.closest("[role=tabpanel]")?.querySelector<HTMLInputElement>("input[type=search]")?.focus();
            setStructure(null);
          }}>{j.all}</button>
        </div>
      )}
      <Lines key={structure ?? "all"} ids={structure ? catalogue.related(structure) : [null]} catalogue={catalogue} lost={lost} />
    </>
  );
}

function Lines({ ids, catalogue, lost }: Pick<PartProps, "catalogue" | "lost"> & { ids: Array<string | null> }) {
  const [lines, setLines] = useState<JournalLine[] | null>(null);
  const [failed, setFailed] = useState<DeclarationOutcome | null>(null);
  const [more, setMore] = useState(false);
  const [asked, setAsked] = useState<{ before: number | null }>({ before: null });
  const [loading, setLoading] = useState(true);
  const list = useRef<HTMLUListElement>(null);
  const [added, setAdded] = useState<number | null>(null);
  const key = ids.join(" ");

  useEffect(() => {
    let live = true;
    const apply = (outcome: DeclarationOutcome, next: JournalLine[], rest: boolean) => {
      if (!live || lost(outcome)) return;
      setLoading(false);
      if (outcome !== "ok") return setFailed(outcome);
      setMore(rest);
      setLines((previous) => (asked.before === null ? next : [...(previous ?? []), ...next]));
      if (asked.before !== null && next[0]) setAdded(next[0].id);
    };
    readPage(key ? key.split(" ") : [null], asked.before).then(
      ({ outcome, lines: next, more: rest }) => apply(outcome, next, rest),
      () => apply("panne", [], false),
    );
    return () => {
      live = false;
    };
  }, [key, asked, lost]);

  // La suite arrivée, le clavier va à sa première ligne : le bouton « plus anciennes » peut avoir disparu.
  useEffect(() => {
    if (added !== null) list.current?.querySelector<HTMLElement>(`[data-line="${added}"]`)?.focus();
  }, [added]);

  const ask = useCallback((before: number | null) => {
    setFailed(null);
    setLoading(true);
    setAsked({ before });
  }, []);

  return (
    <>
      <ul className="radm-list radm-journal" ref={list}>
        {lines?.map((line) => (
          <li key={line.id}>
            <Line line={line} catalogue={catalogue} />
          </li>
        ))}
      </ul>
      {lines?.length === 0 && <p>{j.empty}</p>}
      <ListState failed={failed} loading={loading} focusRetry={asked.before !== null} onRetry={() => ask(asked.before)} />
      {more && !failed && (
        <button type="button" className="button" disabled={loading} onClick={() => ask(lines!.at(-1)!.id)}>{j.more}</button>
      )}
    </>
  );
}

function valueOf(line: JournalLine): string | null {
  if (!line.value) return null;
  if (/^(habilitation|demande)_/.test(line.action)) return ROLES.includes(line.value as Role) ? declaredRoles[line.value as Role] : line.value;
  const field = DECLARED_FIELDS.find((known) => known === line.field);
  return field ? declaredValue(field, line.value) : line.value;
}

/** La base ne nomme un destinataire que pour les habilitations, les décisions, les demandes traitées et les reconfirmations annulées. */
const TARGETED = ["declaration_acceptee", "declaration_refusee", "confirmation_retiree", "demande_acceptee", "demande_refusee"];
const hasTarget = (action: string) => action.startsWith("habilitation_") || TARGETED.includes(action);

function Line({ line, catalogue }: { line: JournalLine; catalogue: Catalogue }) {
  const field = line.field && declaredFields[line.field] ? declaredFields[line.field].label : null;
  const value = valueOf(line);
  const title = `radm-line-${line.id}`;
  return (
    <article aria-labelledby={title} data-line={line.id} tabIndex={-1}>
      <h2 id={title}>{j.actions[line.action] ?? line.action}</h2>
      <p className="hint">{moment(line.at)}</p>
      <p className="radm-value"><b><Place catalogue={catalogue} id={line.structure} /></b></p>
      {(field || value) && <p>{field ? `${field} : ` : `${t.role} : `}{value}</p>}
      <Facts rows={[
        [j.actor, line.actorEmail ?? t.noAccount],
        ...(hasTarget(line.action) ? [[j.target, line.targetEmail ?? t.noAccount] as [string, string]] : []),
        ...(line.reason ? [[j.reason, line.reason] as [string, string]] : []),
      ]} />
    </article>
  );
}
