"use client";

import { useState } from "react";
import { addLine, BASES, COUNT_MAX, formatMass, GRAMS_MAX, LINES_MAX, lineWeight, NAME_MAX, packTotals, parseGrams, removeLine, setCount, totalsText, type Basis, type Line } from "@/features/preparation-sorties/logique/sortie/pack";
import { ageText, forgetGear, GEAR_MAX, keepGear, parseGear, setGearDates, type Gear } from "@/features/preparation-sorties/logique/sortie/gear";
import { frAtelier } from "@/shared/i18n/fr-atelier";
import { useStoredValue } from "@/shared/stockage/browser-store";
import { today } from "@/features/climat-glaciers/useGlaciers";

const KEY = "alpisafe.materiel";

/** La mémoire de secours cache un refus : on relit le stockage pour ne pas annoncer un objet gardé à tort. */
const kept = (gear: Gear[]) => {
  try {
    return window.localStorage.getItem(KEY) === JSON.stringify(gear);
  } catch {
    return false;
  }
};

const basisLabel = (basis: Basis) => BASES.find((item) => item.id === basis)!.label;

function Shown({ line }: { line: Line }) {
  const weight = lineWeight(line);
  if (!weight || !line.weight) return <>poids non renseigné</>;
  return (
    <>
      {formatMass(weight.grams)} {basisLabel(weight.basis)}
      {line.count > 1 && ` (${line.count} × ${formatMass(line.weight.grams)})`}
    </>
  );
}

/** `titled={false}` : le titre est déjà celui du repli qui contient ce bloc. */
export function PackSection({ lines, onChange, titled = true }: { lines: Line[]; onChange: (lines: Line[]) => void; titled?: boolean }) {
  const [name, setName] = useState("");
  const [grams, setGrams] = useState("");
  const [basis, setBasis] = useState<Basis>("pese");
  const [count, setCountText] = useState("1");
  const [gear, setGear] = useStoredValue(KEY, parseGear);
  const [chosen, setChosen] = useState("");
  const [doomed, setDoomed] = useState(false);
  const [notKept, setNotKept] = useState(false);

  const parsed = parseGrams(grams);
  const number = /^\d+$/.test(count.trim()) ? Number(count) : Number.NaN;
  const full = lines.length >= LINES_MAX;
  const totals = packTotals(lines);
  const text = totalsText(totals);
  const known = gear.find((item) => item.name === chosen);

  const add = () => {
    if (!parsed.ok) return;
    onChange(addLine(lines, { name, grams: parsed.grams, basis, count: number }));
    setName("");
    setGrams("");
    setCountText("1");
  };
  const store = (next: Gear[]) => {
    setGear(next);
    setNotKept(!kept(next));
    setDoomed(false);
  };

  return (
    <section aria-labelledby={titled ? "pack-title" : undefined} aria-label={titled ? undefined : "Sac et poids"} className="stack">
      {titled && <h2 id="pack-title">Sac et poids</h2>}
      {lines.length > 0 && (
        <ul className="pack" aria-label="Lignes du sac">
          {lines.map((line) => (
            <li key={line.name}>
              <div>
                <strong>{line.name}</strong>
                <small><Shown line={line} /></small>
              </div>
              <label className="pack-count">
                <span className="sr-only">Quantité de {line.name}</span>
                <input type="number" inputMode="numeric" min={1} max={COUNT_MAX} value={line.count} onChange={(event) => onChange(setCount(lines, line.name, Number(event.target.value)))} />
              </label>
              <div className="row">
                <button type="button" className="button button-quiet" data-tone="valide" onClick={() => store(keepGear(gear, line))} aria-label={`Garder ${line.name} dans mon matériel`}>Garder</button>
                <button type="button" className="button button-quiet button-petit" data-tone="danger" onClick={() => onChange(removeLine(lines, line.name))} aria-label={`Retirer ${line.name}`}>Retirer</button>
              </div>
            </li>
          ))}
        </ul>
      )}
      {text && <p role="status" data-testid="pack-totals"><strong>{text}</strong></p>}
      <form className="stack" onSubmit={(event) => { event.preventDefault(); add(); }}>
        <div className="fields">
          <div className="field">
            <label>
              <span>Objet</span>
              <input type="text" value={name} maxLength={NAME_MAX} autoComplete="off" disabled={full} onChange={(event) => setName(event.target.value)} />
            </label>
          </div>
          <div className="field">
            <label>
              <span>Poids d’un objet, en grammes</span>
              <input type="text" inputMode="numeric" value={grams} autoComplete="off" disabled={full} aria-invalid={!parsed.ok || undefined} aria-describedby={parsed.ok ? undefined : "pack-grams-error"} onChange={(event) => setGrams(event.target.value)} />
            </label>
            {!parsed.ok && <p id="pack-grams-error" className="field-error">{frAtelier.pack.badGrams.replace("50 000", GRAMS_MAX.toLocaleString("fr-FR"))}</p>}
          </div>
          <div className="field">
            <label>
              <span>Ce poids est</span>
              <select value={basis} onChange={(event) => setBasis(event.target.value as Basis)}>
                {BASES.map((item) => <option key={item.id} value={item.id}>{item.label}</option>)}
              </select>
            </label>
          </div>
          <div className="field">
            <label>
              <span>Quantité</span>
              <input type="number" inputMode="numeric" min={1} max={COUNT_MAX} value={count} disabled={full} onChange={(event) => setCountText(event.target.value)} />
            </label>
          </div>
        </div>
        <div className="row">
          <button type="submit" className="button" data-tone="valide" disabled={full || !name.trim() || !parsed.ok || !Number.isInteger(number) || number < 1 || number > COUNT_MAX}>Ajouter au sac</button>
        </div>
      </form>
      {full && <p className="hint">{frAtelier.pack.full}</p>}
      <p className="hint">{frAtelier.pack.unknown}</p>

      <details className="method">
        <summary>{frAtelier.pack.gearTitle(gear.length)}</summary>
        {gear.length === 0 ? (
          <p className="hint">{frAtelier.pack.noGear}</p>
        ) : (
          <>
            <div className="field">
              <label>
                <span>Objet de mon matériel</span>
                <select value={known?.name ?? ""} onChange={(event) => { setChosen(event.target.value); setDoomed(false); }}>
                  <option value="">Choisir</option>
                  {gear.map((item) => <option key={item.name} value={item.name}>{item.name}{item.weight ? ` · ${formatMass(item.weight.grams)} ${basisLabel(item.weight.basis)}` : ""}</option>)}
                </select>
              </label>
            </div>
            {known && (
              <div className="fields">
                {(["since", "checked"] as const).map((field) => {
                  const age = ageText(known[field] ?? "", today());
                  return (
                    <div className="field" key={field}>
                      <label>
                        <span>{frAtelier.pack[field]}</span>
                        <input type="date" value={known[field] ?? ""} onChange={(event) => store(setGearDates(gear, known.name, { [field]: event.target.value }))} />
                      </label>
                      {age && <p className="hint">{age}</p>}
                    </div>
                  );
                })}
              </div>
            )}
            {known && <p className="hint">{frAtelier.pack.maker}</p>}
            {known && (
              <div className="row">
                <button type="button" className="button" data-tone="valide" disabled={full} onClick={() => onChange(addLine(lines, { name: known.name, grams: known.weight?.grams ?? null, basis: known.weight?.basis ?? "pese", count: 1 }))}>Ajouter au sac</button>
                {doomed ? (
                  <>
                    <button type="button" className="button button-primary" data-tone="danger" onClick={() => { store(forgetGear(gear, known.name)); setChosen(""); }}>Confirmer l’oubli</button>
                    <button type="button" className="button button-quiet" data-tone="danger" onClick={() => setDoomed(false)}>Annuler</button>
                  </>
                ) : (
                  <button type="button" className="button button-quiet" data-tone="danger" onClick={() => setDoomed(true)}>Oublier cet objet</button>
                )}
              </div>
            )}
          </>
        )}
        {gear.length >= GEAR_MAX && <p className="hint">{frAtelier.pack.gearFull}</p>}
        <p className="hint">{frAtelier.pack.gear}</p>
      </details>
      {notKept && <p role="alert" className="notice notice-warn">{frAtelier.pack.notKept}</p>}
    </section>
  );
}
