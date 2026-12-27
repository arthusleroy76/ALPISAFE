"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { adminDeclarations, decideDeclaration, publicDeclarations } from "@/features/refuges/donnees/declarations";
import { declaredToday, isAcceptableText, upcoming, type AdminDeclaration } from "@/features/refuges/logique/declarations";
import { frAdministration as t } from "@/shared/i18n/fr-refuges-administration";
import { declarationErrors, declaredDay, declaredFields, declaredPeriod, declaredRoles, declaredValue } from "@/shared/i18n/fr-refuges-declarations";
import { Facts, Failure, ListState, parisToday, Place, useAnnounce, useLoad, type PartProps } from "./common";

const waiting = () => adminDeclarations("en_attente");

export function PendingPart({ catalogue, lost, sending, send }: PartProps) {
  const { data, failed, reload } = useLoad(waiting, lost);
  const { say, status } = useAnnounce();
  /** Change à chaque réponse : ce qui est publié est alors relu, et « Accepter » attend. */
  const [round, setRound] = useState(0);

  function decide(item: AdminDeclaration, accept: boolean, reason: string) {
    const what = `${catalogue.full(item.structure)}, ${declaredFields[item.field].label}`;
    if (reason && !isAcceptableText(reason)) return say(t.pending.reasonRefused);
    say("");
    void send(item.id, () => decideDeclaration(item.id, accept, reason || undefined), (outcome) => {
      if (outcome === "ok") say((accept ? t.pending.accepted : t.pending.refused)(what));
      else say(`${what} : ${declarationErrors[outcome]}${outcome === "plus-recente" ? ` ${t.pending.refuseNewer}` : ""}`);
      setRound((n) => n + 1);
      return reload();
    });
  }

  const list = data?.declarations;
  return (
    <>
      <p className="radm-lede">{t.pending.reminder}</p>
      {status}
      <ListState failed={failed} loading={!data && !failed} onRetry={reload} />
      {list?.length === 0 && <p>{t.pending.empty}</p>}
      {list && list.length >= 200 && <p className="hint">{t.capped(200)}</p>}
      <ul className="radm-list">
        {list?.map((item) => (
          <li key={item.id}>
            <Proposal item={item} catalogue={catalogue} lost={lost} round={round} busy={sending !== null} onDecide={decide} />
          </li>
        ))}
      </ul>
    </>
  );
}

function Proposal({ item, catalogue, lost, round, busy, onDecide }: Pick<PartProps, "catalogue" | "lost"> & {
  item: AdminDeclaration;
  round: number;
  busy: boolean;
  onDecide: (item: AdminDeclaration, accept: boolean, reason: string) => void;
}) {
  const [reason, setReason] = useState("");
  const ids = catalogue.related(item.structure);
  // « Lu » ne vaut que pour ce tour et ces identifiants : une lecture plus ancienne ne réactive rien.
  const wanted = `${round} ${ids.join(" ")}`;
  const [read, setRead] = useState("");
  const title = `radm-proposal-${item.id}`;
  return (
    <article aria-labelledby={title}>
      <h2 id={title}><Place catalogue={catalogue} id={item.structure} /></h2>
      <p className="radm-value"><span>{declaredFields[item.field].label}</span> <b>{declaredValue(item.field, item.value)}</b></p>
      <Facts rows={[
        [t.period, declaredPeriod(item.start, item.end)],
        [t.role, declaredRoles[item.role]],
        [t.account, item.email ?? t.noAccount],
        [t.declaredOn, declaredDay(item.declaredOn)],
      ]} />
      {catalogue.ready
        ? <Published key={wanted} item={item} token={wanted} ids={ids} lost={lost} onRead={setRead} />
        : <p className={catalogue.failed ? "notice notice-warn" : "hint"}>{catalogue.failed ? t.pending.noCatalogue : t.loading}</p>}
      <label className="radm-field">
        <span>{t.pending.reason}</span>
        <input type="text" maxLength={500} value={reason} onChange={(event) => setReason(event.target.value)} aria-describedby={`${title}-help`} />
      </label>
      <p className="hint" id={`${title}-help`}>{t.pending.reasonHelp}</p>
      <div className="radm-actions">
        <button type="button" className="button button-primary" disabled={busy || !catalogue.ready || read !== wanted} onClick={() => onDecide(item, true, reason.trim())}>{t.pending.accept}</button>
        <button type="button" className="button" disabled={busy} onClick={() => onDecide(item, false, reason.trim())}>{t.pending.refuse}</button>
      </div>
    </article>
  );
}

/** La lecture publique prend 5 identifiants au plus. */
const MERGEABLE = 5;

/**
 * Ce que la fiche montre pour ce champ, par la lecture publique : un seul appel rend les lignes de tous les
 * identifiants de la dernière déclarée à la première, l'ordre qui départage. Au-delà de 5 identifiants, les appels
 * ne sont plus comparables : toutes les valeurs publiées sont montrées, sans en choisir une.
 */
function Published({ item, ids, token, lost, onRead }: {
  item: AdminDeclaration;
  ids: string[];
  token: string;
  lost: PartProps["lost"];
  onRead: (token: string) => void;
}) {
  const key = ids.join(" ");
  const load = useCallback(async () => {
    const all = key.split(" ");
    const chunks = Array.from({ length: Math.ceil(all.length / MERGEABLE) }, (_, i) => all.slice(i * MERGEABLE, (i + 1) * MERGEABLE));
    const answers = await Promise.all(chunks.map(publicDeclarations));
    const outcome = answers.find((answer) => answer.outcome !== "ok")?.outcome ?? "ok";
    return { outcome, declarations: answers.flatMap((answer) => answer.declarations) };
  }, [key]);
  const { data, failed, reload } = useLoad(load, lost);

  useEffect(() => {
    if (data) onRead(token);
  }, [data, token, onRead]);

  const { current, next } = useMemo(() => {
    const today = parisToday();
    const same = (data?.declarations ?? []).filter((d) => d.field === item.field);
    const groups = ids.length > MERGEABLE ? same.map((d) => [d]) : [same];
    return { current: groups.flatMap((group) => declaredToday(group, today)), next: upcoming(same, today) };
  }, [data, item.field, ids.length]);

  return (
    <div className="radm-published">
      <h3>{t.pending.today}</h3>
      {failed ? <Failure text={t.pending.publishedFailed} onRetry={reload} /> : <ListState failed={null} loading={!data} onRetry={reload} />}
      {data && current.length === 0 && <p>{t.pending.nothing}</p>}
      {current.flatMap(({ status, declarations }, group) =>
        declarations.map((d, i) => (
          <p key={`${group}-${i}`}>
            <b>{declaredValue(d.field, d.value)}</b>
            {status === "a-actualiser" ? `, ${t.pending.stale}` : status === "annonce" ? `, ${t.pending.announced}` : ""}
            <span className="hint">{declaredPeriod(d.start, d.end)} · {t.pending.confirmed(declaredRoles[d.role], declaredDay(d.confirmedOn))}</span>
          </p>
        )))}
      {next.length > 0 && (
        <>
          <h3>{t.pending.upcoming}</h3>
          {next.map((d, i) => (
            <p key={i}>
              <b>{declaredValue(d.field, d.value)}</b>
              <span className="hint">{declaredPeriod(d.start, d.end)} · {t.pending.confirmed(declaredRoles[d.role], declaredDay(d.confirmedOn))}</span>
            </p>
          ))}
        </>
      )}
    </div>
  );
}
