"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import type { Point } from "@/features/refuges/logique/catalogue/points";
import { searchByName } from "@/features/refuges/logique/catalogue/recherche-nom";
import { parisDay } from "@/features/refuges/logique/paris-day";
import "@/features/refuges/recherche.css";

export type StructureSearchProps = {
  catalogue: {
    ready: boolean;
    points: Point[];
    name: (id: string) => string;
    /** Ce qui départage les homonymes. */
    where: (id: string) => string;
    full: (id: string) => string;
  };
  label: string;
  action: (name: string) => string;
  onPick: (id: string) => void;
  texts: { none: string; found: (count: number) => string; more: (count: number) => string; picked: (name: string) => string };
  /** La classe du champ, propre à chaque écran. */
  fieldClass: string;
  /** Sous les résultats, dès qu'il y en a : le crédit de la source. */
  footer?: ReactNode;
};

const RESULTS = 8;

/** Recherche par nom dans le catalogue ; chaque résultat dit altitude, pays et massif pour départager les homonymes. */
export function StructureSearch({ catalogue, label, action, onPick, texts, fieldClass, footer }: StructureSearchProps) {
  const [query, setQuery] = useState("");
  const [shown, setShown] = useState(RESULTS);
  /** Rang du premier résultat découvert par « Voir plus » : le clavier y va, le bouton pouvant disparaître. */
  const [revealed, setRevealed] = useState<number | null>(null);
  const [picked, setPicked] = useState("");
  const input = useRef<HTMLInputElement>(null);
  const list = useRef<HTMLUListElement>(null);
  const found = searchByName(catalogue.points, query, parisDay());

  useEffect(() => {
    if (revealed !== null) list.current?.querySelectorAll("button")[revealed]?.focus();
  }, [revealed]);
  return (
    <div className="recherche">
      <label className={fieldClass}>
        <span>{label}</span>
        <input
          ref={input} type="search" autoComplete="off" value={query} disabled={!catalogue.ready}
          onChange={(event) => { setQuery(event.target.value); setShown(RESULTS); setRevealed(null); setPicked(""); }}
          onKeyDown={(event) => { if (event.key === "Enter") event.preventDefault(); }}
        />
      </label>
      <div aria-live="polite">
        {query.trim() && catalogue.ready && found.length === 0 && <p className="hint">{texts.none}</p>}
        {query.trim() && found.length > 0 && <p className="sr-only">{texts.found(found.length)}</p>}
        {picked && <p className="sr-only">{texts.picked(picked)}</p>}
      </div>
      {found.length > 0 && (
        <ul className="recherche-resultats" ref={list}>
          {found.slice(0, shown).map((point) => {
            const where = catalogue.where(point.id);
            return (
              <li key={point.id}>
                <button
                  type="button" aria-label={action(catalogue.full(point.id))}
                  onClick={() => { onPick(point.id); setPicked(catalogue.full(point.id)); setQuery(""); input.current?.focus(); }}
                >
                  {/* L'espace compte : sans lui, le texte visible colle le nom au lieu et ne figure plus dans le libellé. */}
                  <b>{catalogue.name(point.id)}</b>{" "}
                  <span>{where}</span>
                </button>
              </li>
            );
          })}
        </ul>
      )}
      {found.length > shown && (
        <button type="button" className="button" onClick={() => { setRevealed(shown); setShown(shown + RESULTS); }}>
          {texts.more(found.length - shown)}
        </button>
      )}
      {found.length > 0 && footer}
    </div>
  );
}
