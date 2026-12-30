"use client";

import { useState, type ReactNode } from "react";
import {
  addItem, applyModel, countDone, describeModel, findModel, ITEM_MAX, ITEMS_MAX, makeModel, MODEL_NAME_MAX, MODELS_MAX, parseModels, publishedListsFor,
  removeModel, saveModel, SEASONS, sortModels, toggleItem, type Item, type Model, type Season,
} from "@/features/preparation-sorties/logique/sortie/checklist";
import type { ActivityId } from "@/features/preparation-sorties/logique/sortie/rating";
import { frAtelier } from "@/shared/i18n/fr-atelier";
import { useStoredValue } from "@/shared/stockage/browser-store";

const KEY = "alpisafe.modeles-checklist";

/** La mémoire de secours cache un refus : on relit le stockage pour ne pas annoncer un modèle gardé à tort. */
const kept = (models: Model[]) => {
  try {
    return window.localStorage.getItem(KEY) === JSON.stringify(models);
  } catch {
    return false;
  }
};

export function ChecklistSection({ items, activity, days, onChange, titled = true, addText = { field: "Ajouter une ligne", button: "Ajouter" }, under }: {
  items: Item[];
  activity: ActivityId | "";
  days: string;
  onChange: (items: Item[]) => void;
  /** `false` : le titre est déjà celui du repli qui contient ce bloc. */
  titled?: boolean;
  addText?: { field: string; button: string };
  /** Ce qui se note sous une ligne, hors de l'ancienne carte. */
  under?: (item: Item) => ReactNode;
}) {
  const [label, setLabel] = useState("");
  const [models, setModels] = useStoredValue(KEY, parseModels);
  const [chosen, setChosen] = useState("");
  const [name, setName] = useState("");
  const [season, setSeason] = useState<Season>("toute");
  // La suppression se confirme : il n'y a pas de retour en arrière.
  const [doomed, setDoomed] = useState(false);
  const [notKept, setNotKept] = useState(false);

  const full = items.length >= ITEMS_MAX;
  const { matching, others } = sortModels(models, activity, days);
  const model = findModel(models, chosen);
  const replaced = findModel(models, name);
  const noRoom = !replaced && models.length >= MODELS_MAX;
  const published = publishedListsFor(activity);

  const add = () => {
    onChange(addItem(items, label));
    setLabel("");
  };
  const store = (next: Model[]) => {
    setModels(next);
    setNotKept(!kept(next));
    setDoomed(false);
  };
  const keep = () => {
    const next = makeModel(name, items, activity, season, days);
    if (!next) return;
    store(saveModel(models, next));
    setChosen(next.name);
    setName("");
  };
  const options = (list: Model[], group: string) =>
    list.length > 0 && (
      <optgroup label={group}>
        {list.map((item) => <option key={item.name} value={item.name}>{describeModel(item)}</option>)}
      </optgroup>
    );

  return (
    <section aria-labelledby={titled ? "checklist-title" : undefined} aria-label={titled ? undefined : "Checklist"} className="stack">
      {titled && <h2 id="checklist-title">Checklist</h2>}
      {items.length > 0 && (
        <ul className="checks checklist" aria-label="Lignes de la checklist">
          {items.map((item) => (
            <li key={item.label}>
              <label>
                <input type="checkbox" checked={item.done} onChange={() => onChange(toggleItem(items, item.label))} />
                <span>{item.label}</span>
              </label>
              <button type="button" className="button button-quiet button-petit" data-tone="danger" onClick={() => onChange(items.filter((other) => other !== item))} aria-label={`Retirer ${item.label}`}>Retirer</button>
              {under?.(item)}
            </li>
          ))}
        </ul>
      )}
      <form className="search-line" onSubmit={(event) => { event.preventDefault(); add(); }}>
        <div className="field">
          <label>
            <span>{addText.field}</span>
            <input type="text" value={label} maxLength={ITEM_MAX} autoComplete="off" disabled={full} onChange={(event) => setLabel(event.target.value)} />
          </label>
        </div>
        <button type="submit" className="button" data-tone="valide" disabled={full || !label.trim()}>{addText.button}</button>
      </form>
      {full && <p className="hint">{frAtelier.checklist.full}</p>}
      {items.length > 0 && <p className="hint">{frAtelier.checklist.count(countDone(items), items.length)}</p>}
      <p className="hint">{frAtelier.checklist.unknown}</p>

      <details className="method">
        <summary>{frAtelier.checklist.modelsTitle(models.length)}</summary>
        {models.length === 0 ? (
          <p className="hint">{frAtelier.checklist.noModel}</p>
        ) : (
          <>
            <div className="field">
              <label>
                <span>Modèle à reprendre</span>
                <select value={model?.name ?? ""} onChange={(event) => { setChosen(event.target.value); setDoomed(false); }}>
                  <option value="">Choisir</option>
                  {options(matching, "Pour cette activité et cette durée")}
                  {options(others, "Autres modèles")}
                </select>
              </label>
            </div>
            {model && (
              <div className="row">
                <button type="button" className="button" data-tone="valide" onClick={() => onChange(applyModel(items, model))}>Reprendre ce modèle</button>
                {doomed ? (
                  <>
                    <button type="button" className="button button-primary" data-tone="danger" onClick={() => { store(removeModel(models, model.name)); setChosen(""); }}>Confirmer la suppression</button>
                    <button type="button" className="button button-quiet" data-tone="danger" onClick={() => setDoomed(false)}>Annuler</button>
                  </>
                ) : (
                  <button type="button" className="button button-quiet" data-tone="danger" onClick={() => setDoomed(true)}>Supprimer ce modèle</button>
                )}
              </div>
            )}
          </>
        )}
        <form className="stack" onSubmit={(event) => { event.preventDefault(); keep(); }}>
          <div className="fields">
            <div className="field">
              <label>
                <span>Nom du modèle</span>
                <input type="text" value={name} maxLength={MODEL_NAME_MAX} autoComplete="off" onChange={(event) => setName(event.target.value)} />
              </label>
            </div>
            <div className="field">
              <label>
                <span>Saison du modèle</span>
                <select value={season} onChange={(event) => setSeason(event.target.value as Season)}>
                  {SEASONS.map((item) => <option key={item.id} value={item.id}>{item.label}</option>)}
                </select>
              </label>
            </div>
          </div>
          <div className="row">
            <button type="submit" className="button" data-tone={replaced ? "moyen" : "valide"} disabled={!name.trim() || !items.length || noRoom}>{replaced ? "Remplacer le modèle" : "Garder comme modèle"}</button>
          </div>
        </form>
        {noRoom && <p className="hint">{frAtelier.checklist.modelsFull}</p>}
        <p className="hint">{frAtelier.checklist.models}</p>
      </details>
      {notKept && <p role="alert" className="notice notice-warn">{frAtelier.checklist.notKept}</p>}

      {published.length ? (
        <>
          <p className="hint">{frAtelier.checklist.published}</p>
          <ul className="published">
            {published.map((list) => (
              <li key={list.url}>
                <a href={list.url} target="_blank" rel="noopener noreferrer">{list.publisher} : « {list.title} », {list.dated}</a>
              </li>
            ))}
          </ul>
        </>
      ) : (
        <p className="hint">{frAtelier.checklist.noPublished}</p>
      )}
    </section>
  );
}
