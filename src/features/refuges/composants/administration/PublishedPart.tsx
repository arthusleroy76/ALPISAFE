"use client";

import { useCallback, useState } from "react";
import { ownDeclarations, withdrawDeclaration } from "@/features/refuges/donnees/declarations";
import { declaredToday, type DeclarationOutcome, type OwnDeclaration } from "@/features/refuges/logique/declarations";
import { parisDay } from "@/features/refuges/logique/paris-day";
import { frAdministration as t } from "@/shared/i18n/fr-refuges-administration";
import { declarationErrors, declaredDay, declaredFields, declaredPeriod, declaredRoles, declaredValue } from "@/shared/i18n/fr-refuges-declarations";
import { Facts, ListState, Place, StructureSearch, useAnnounce, useLoad, Withdraw, type PartProps } from "./common";

const p = t.published;
const o = t.outdated;

export function PublishedPart(props: PartProps) {
  const { catalogue } = props;
  const [structure, setStructure] = useState<string | null>(null);
  const { say, status } = useAnnounce();
  return (
    <>
      <p className="radm-lede">{p.lede}</p>
      <StructureSearch catalogue={catalogue} label={p.search} action={t.journal.see} onPick={(id) => { say(""); setStructure(id); }} />
      {status}
      {structure && <Published key={structure} {...props} structure={structure} say={say} />}
    </>
  );
}

/** Tout ce qui est publié sous les identifiants du lieu, encore valable ou non : la base le rend à l'administrateur. */
async function readPublished(ids: string[]) {
  const answers = await Promise.all(ids.map(ownDeclarations));
  const refused = answers.find((answer) => answer.outcome !== "ok")?.outcome ?? "ok";
  // Un administrateur lit tous les refuges : « non habilité » veut dire qu'il ne l'est plus.
  const outcome: DeclarationOutcome = refused === "non-habilite" ? "reserve" : refused;
  const declarations = answers.flatMap((answer) => answer.declarations)
    .filter((item) => item.state === "publiee")
    .sort((a, b) => a.start.localeCompare(b.start));
  return { outcome, declarations };
}

function Published({ catalogue, lost, sending, send, structure, say }: PartProps & { structure: string; say: (text: string) => void }) {
  const ids = catalogue.related(structure).join(" ");
  const load = useCallback(() => readPublished(ids.split(" ")), [ids]);
  const { data, failed, reload } = useLoad(load, lost);
  const place = catalogue.full(structure);

  function withdraw(item: OwnDeclaration) {
    const what = `${place}, ${declaredFields[item.field].label}`;
    say("");
    void send(item.id, () => withdrawDeclaration(item.id), (outcome) => {
      say(outcome === "ok" ? o.withdrawn(what) : `${what} : ${declarationErrors[outcome]}`);
      return reload();
    });
  }

  return (
    <section>
      <h2><Place catalogue={catalogue} id={structure} /></h2>
      <ListState failed={failed} loading={!data && !failed} onRetry={reload} />
      {data?.declarations.length === 0 && <p>{p.empty}</p>}
      <ul className="radm-list">
        {data?.declarations.map((item) => (
          <li key={item.id}>
            <Item item={item} place={place} busy={sending !== null} onWithdraw={() => withdraw(item)} />
          </li>
        ))}
      </ul>
    </section>
  );
}

function Item({ item, place, busy, onWithdraw }: { item: OwnDeclaration; place: string; busy: boolean; onWithdraw: () => void }) {
  const title = `radm-published-${item.id}`;
  const status = declaredToday([item], parisDay())[0]?.status;
  const said = { actuel: p.current, annonce: o.announced, "a-actualiser": o.stale };
  const field = declaredFields[item.field].label;
  return (
    <article aria-labelledby={`${title} ${title}-value`}>
      <h3 id={title}>{field}</h3>
      <p id={`${title}-value`}>{declaredValue(item.field, item.value)}</p>
      <p>{status ? said[status] : o.upcoming} {p.confirmedOn(declaredDay(item.confirmedOn))}</p>
      <Facts rows={[
        [t.period, declaredPeriod(item.start, item.end)],
        [t.role, declaredRoles[item.role]],
        [t.declaredOn, declaredDay(item.declaredOn)],
      ]} />
      <Withdraw id={`${title}-warning`} warning={p.warning(declaredRoles[item.role], place, field, declaredPeriod(item.start, item.end))} busy={busy} onConfirm={onWithdraw} />
    </article>
  );
}
