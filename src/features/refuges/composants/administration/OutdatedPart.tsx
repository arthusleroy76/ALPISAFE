"use client";

import { useEffect, useRef, useState } from "react";
import { adminDeclarations, withdrawDeclaration } from "@/features/refuges/donnees/declarations";
import { declaredToday, type AdminDeclaration } from "@/features/refuges/logique/declarations";
import { frAdministration as t } from "@/shared/i18n/fr-refuges-administration";
import { declarationErrors, declaredDay, declaredFields, declaredPeriod, declaredRoles, declaredValue } from "@/shared/i18n/fr-refuges-declarations";
import { Facts, ListState, parisToday, Place, showConfirm, useAnnounce, useLoad, type Catalogue, type PartProps } from "./common";

const o = t.outdated;
const outdated = () => adminDeclarations("perimees");
const age = (since: string, today: string) => Math.round((Date.parse(today) - Date.parse(since)) / 86_400_000);

export function OutdatedPart({ catalogue, lost, sending, send }: PartProps) {
  const { data, failed, reload } = useLoad(outdated, lost);
  const { say, status } = useAnnounce();
  const list = data?.declarations.toSorted((a, b) => a.confirmedOn.localeCompare(b.confirmedOn));

  function withdraw(item: AdminDeclaration) {
    const what = `${catalogue.full(item.structure)}, ${declaredFields[item.field].label}`;
    say("");
    void send(item.id, () => withdrawDeclaration(item.id), (outcome) => {
      say(outcome === "ok" ? o.withdrawn(what) : `${what} : ${declarationErrors[outcome]}`);
      return reload();
    });
  }

  return (
    <>
      <p className="radm-lede">{o.lede}</p>
      {status}
      <ListState failed={failed} loading={!data && !failed} onRetry={reload} />
      {list?.length === 0 && <p>{o.empty}</p>}
      {list && list.length >= 200 && <p className="hint">{t.capped(200)}</p>}
      <ul className="radm-list">
        {list?.map((item) => (
          <li key={item.id}>
            <Stale item={item} catalogue={catalogue} busy={sending !== null} onWithdraw={withdraw} />
          </li>
        ))}
      </ul>
    </>
  );
}

function Stale({ item, catalogue, busy, onWithdraw }: {
  item: AdminDeclaration;
  catalogue: Catalogue;
  busy: boolean;
  onWithdraw: (item: AdminDeclaration) => void;
}) {
  const [asking, setAsking] = useState(false);
  const warning = useRef<HTMLParagraphElement>(null);
  const opener = useRef<HTMLButtonElement>(null);
  const cancelled = useRef(false);

  useEffect(() => {
    if (asking) showConfirm(warning.current);
    else if (cancelled.current) opener.current?.focus();
  }, [asking]);

  const today = parisToday();
  const shown = declaredToday([item], today)[0]?.status;
  const title = `radm-stale-${item.id}`;
  return (
    <article aria-labelledby={title}>
      <h2 id={title}><Place catalogue={catalogue} id={item.structure} /></h2>
      <p className="radm-value"><span>{declaredFields[item.field].label}</span> <b>{declaredValue(item.field, item.value)}</b></p>
      <p><b>{o.age(age(item.confirmedOn, today))}</b>, le {declaredDay(item.confirmedOn)}. {shown === "annonce" ? o.announced : shown ? o.stale : o.upcoming}</p>
      <Facts rows={[
        [t.period, declaredPeriod(item.start, item.end)],
        [t.role, declaredRoles[item.role]],
        [t.account, item.email ?? t.noAccount],
      ]} />
      {asking ? (
        <div className="radm-confirm">
          <p className="notice notice-warn" id={`${title}-warning`} ref={warning} tabIndex={-1}>
            {o.warning(item.email, catalogue.full(item.structure), declaredFields[item.field].label)}
          </p>
          <div className="radm-actions">
            <button type="button" className="button button-primary" disabled={busy} aria-describedby={`${title}-warning`} onClick={() => onWithdraw(item)}>{t.grants.revokeConfirm}</button>
            <button type="button" className="button" disabled={busy} aria-describedby={`${title}-warning`} onClick={() => { cancelled.current = true; setAsking(false); }}>{t.grants.cancel}</button>
          </div>
        </div>
      ) : (
        <button ref={opener} type="button" className="button" onClick={() => setAsking(true)}>{o.withdraw}</button>
      )}
    </article>
  );
}
