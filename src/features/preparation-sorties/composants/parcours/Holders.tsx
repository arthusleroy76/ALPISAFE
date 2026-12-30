import type { Item } from "@/features/preparation-sorties/logique/sortie/checklist";
import { frPorteurs as t } from "@/shared/i18n/fr-porteurs";

/** Sous une ligne : qui la porte. Facultatif, replié tant qu'on ne le demande pas. */
export function Holders({ item, participants, onSet }: { item: Item; participants: string[]; onSet: (name: string, on: boolean) => void }) {
  const said = item.holders ? t.by(item.holders.join(", ")) : t.nobody;
  return (
    <details className="more prep-holders">
      <summary className="button button-quiet button-petit" aria-label={`${t.who(item.label)}, ${said}`}>{said}</summary>
      <fieldset>
        <legend className="sr-only">{t.who(item.label)}</legend>
        {participants.map((name) => (
          <label key={name}>
            <input type="checkbox" checked={item.holders?.includes(name) ?? false} onChange={(event) => onSet(name, event.target.checked)} />
            <span>{name}</span>
          </label>
        ))}
      </fieldset>
    </details>
  );
}

/** La même liste, lue par personne. */
export function ByPerson({ items, participants }: { items: Item[]; participants: string[] }) {
  const unheld = items.filter((item) => !item.holders).length;
  return (
    <>
      <dl className="prep-carried">
        {participants.map((name) => (
          <div key={name}>
            <dt>{name}</dt>
            <dd>{items.filter((item) => item.holders?.includes(name)).map((item) => item.label).join(", ") || t.nothing}</dd>
          </div>
        ))}
      </dl>
      {unheld > 0 && <p className="hint">{t.unheld(unheld)}</p>}
      <p className="hint">{t.note}</p>
    </>
  );
}
