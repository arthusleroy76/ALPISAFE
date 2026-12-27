"use client";

import { useCallback, useMemo, useState } from "react";
import { adminDeclarations, decideDeclaration, ownDeclarations } from "@/features/refuges/donnees/declarations";
import { declaredToday, isAcceptableText, upcoming, type AdminDeclaration, type OwnDeclaration } from "@/features/refuges/logique/declarations";
import { frAdministration as t } from "@/shared/i18n/fr-refuges-administration";
import { declarationErrors, declaredDay, declaredFields, declaredPeriod, declaredRoles, declaredValue } from "@/shared/i18n/fr-refuges-declarations";
import { Facts, ListState, parisToday, useAnnounce, useLoad, useSend, type PartProps } from "./common";

const waiting = () => adminDeclarations("en_attente");

export function PendingPart({ catalogue, lost }: PartProps) {
  const { data, failed, reload } = useLoad(waiting, lost);
  const { say, status } = useAnnounce();
  const { sending, send } = useSend(lost, say);
  /** Change à chaque réponse : ce qui est publié est alors relu. */
  const [round, setRound] = useState(0);

  function decide(item: AdminDeclaration, accept: boolean, reason: string) {
    const what = `${catalogue.name(item.structure)}, ${declaredFields[item.field].label}`;
    if (reason && !isAcceptableText(reason)) return say(t.pending.reasonRefused);
    void send(item.id, () => decideDeclaration(item.id, accept, reason || undefined), (outcome) => {
      if (outcome === "ok") say((accept ? t.pending.accepted : t.pending.refused)(what));
      else say(`${what} : ${declarationErrors[outcome]}${outcome === "plus-recente" ? ` ${t.pending.refuseNewer}` : ""}`);
      if (outcome !== "panne") {
        setRound((n) => n + 1);
        reload();
      }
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

function Proposal({ item, catalogue, lost, round, busy, onDecide }: PartProps & {
  item: AdminDeclaration;
  round: number;
  busy: boolean;
  onDecide: (item: AdminDeclaration, accept: boolean, reason: string) => void;
}) {
  const [reason, setReason] = useState("");
  const [read, setRead] = useState(false);
  const name = catalogue.name(item.structure);
  const title = `radm-proposal-${item.id}`;
  return (
    <article aria-labelledby={title}>
      <h2 id={title}>{name}</h2>
      <p className="radm-value"><span>{declaredFields[item.field].label}</span> <b>{declaredValue(item.field, item.value)}</b></p>
      <Facts rows={[
        [t.period, declaredPeriod(item.start, item.end)],
        [t.role, declaredRoles[item.role]],
        [t.account, item.email ?? t.noAccount],
        [t.declaredOn, declaredDay(item.declaredOn)],
      ]} />
      {catalogue.ready || catalogue.failed
        ? <Published key={round} item={item} ids={catalogue.related(item.structure)} lost={lost} onRead={setRead} />
        : <p className="hint">{t.loading}</p>}
      <label className="radm-field">
        <span>{t.pending.reason}</span>
        <input type="text" maxLength={500} value={reason} onChange={(event) => setReason(event.target.value)} aria-describedby={`${title}-help`} />
      </label>
      <p className="hint" id={`${title}-help`}>{t.pending.reasonHelp}</p>
      <div className="radm-actions">
        <button type="button" className="button button-primary" disabled={busy || !read} onClick={() => onDecide(item, true, reason.trim())}>{t.pending.accept}</button>
        <button type="button" className="button" disabled={busy} onClick={() => onDecide(item, false, reason.trim())}>{t.pending.refuse}</button>
      </div>
    </article>
  );
}

/** Ce que la fiche montre pour ce champ, lu par la fonction des gardiens, ouverte à l'administrateur. */
function Published({ item, ids, lost, onRead }: { item: AdminDeclaration; ids: string[]; lost: PartProps["lost"]; onRead: (read: boolean) => void }) {
  const key = ids.join(" ");
  const load = useCallback(async () => {
    const answers = await Promise.all(key.split(" ").map(ownDeclarations));
    const outcome = answers.find((answer) => answer.outcome !== "ok")?.outcome ?? "ok";
    onRead(outcome === "ok");
    return { outcome, declarations: answers.flatMap((answer) => answer.declarations) };
  }, [key, onRead]);
  const { data, failed, reload } = useLoad(load, lost);

  const { current, next } = useMemo(() => {
    const today = parisToday();
    const same: OwnDeclaration[] = (data?.declarations ?? []).filter((d) => d.field === item.field);
    return { current: declaredToday(same, today), next: upcoming(same, today) };
  }, [data, item.field]);

  return (
    <div className="radm-published">
      <h3>{t.pending.today}</h3>
      {failed && <p className="notice notice-warn">{t.pending.publishedFailed}</p>}
      <ListState failed={failed} loading={!data && !failed} onRetry={reload} />
      {data && current.length === 0 && <p>{t.pending.nothing}</p>}
      {current.flatMap(({ status, declarations }) =>
        declarations.map((d) => (
          <p key={d.id}>
            <b>{declaredValue(d.field, d.value)}</b>
            {status === "a-actualiser" ? `, ${t.pending.stale}` : status === "annonce" ? `, ${t.pending.announced}` : ""}
            <span className="hint">{declaredPeriod(d.start, d.end)} · {t.pending.confirmed(declaredRoles[d.role], declaredDay(d.confirmedOn))}</span>
          </p>
        )))}
      {next.length > 0 && (
        <>
          <h3>{t.pending.upcoming}</h3>
          {next.map((d) => (
            <p key={d.id}><b>{declaredValue(d.field, d.value)}</b><span className="hint">{declaredPeriod(d.start, d.end)}</span></p>
          ))}
        </>
      )}
    </div>
  );
}
