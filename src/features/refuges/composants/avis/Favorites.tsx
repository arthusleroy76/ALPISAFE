"use client";

import { useRef, useState } from "react";
import { flushSync } from "react-dom";
import { FAVORITES_KEY, parseFavorites, toggleFavorite, type Favorite } from "@/features/refuges/logique/favoris";
import type { Point } from "@/features/refuges/logique/catalogue/points";
import { ShapeIcon } from "../catalogue/ShapeIcon";
import { useTexts } from "../catalogue/texts";
import { useKept } from "./useKept";

/** `ids` : l'identifiant de la fiche et les anciens, quand deux fiches ont été réunies. */
export function FavoriteButton({ hut, ids }: { hut: Favorite; ids: string[] }) {
  const { favoriteTexts: t } = useTexts();
  const [list, keep, failed] = useKept(FAVORITES_KEY, parseFavorites);
  const added = list.some((favorite) => ids.includes(favorite.id));
  return (
    <div className="sheet-favorite">
      <button type="button" className="button button-petit" aria-pressed={added} onClick={() => keep(toggleFavorite(list, hut, ids))}>
        <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" fill={added ? "currentColor" : "none"} stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round">
          <path d="M12 20s-7.8-4.7-7.8-10.4A4.3 4.3 0 0 1 12 7.3a4.3 4.3 0 0 1 7.8 2.3C19.8 15.3 12 20 12 20z" />
        </svg>
        {added ? t.added : t.add}
      </button>
      {failed && <p role="alert" className="notice notice-warn">{t.notKept}</p>}
    </div>
  );
}

/** La liste se lit sur l'appareil : elle s'affiche sans attendre le catalogue. */
export function FavoriteList({ points, moved, onOpen }: {
  /** `null` : catalogue pas encore lu, rien n'est dit disparu. */
  points: Point[] | null;
  moved: Record<string, string>;
  onOpen: (id: string) => void;
}) {
  const { favoriteTexts: t, refugeLabels, catalogueTexts } = useTexts();
  const [list, keep, failed] = useKept(FAVORITES_KEY, parseFavorites);
  const [removed, setRemoved] = useState("");
  const status = useRef<HTMLParagraphElement>(null);
  const label = (favorite: Favorite) => favorite.name ?? refugeLabels.unnamed(favorite.category);
  const gone = (id: string) => {
    if (!points) return false;
    const point = points.find((known) => known.id === (moved[id] ?? id));
    return !point || point.missing;
  };
  const remove = (favorite: Favorite) => {
    flushSync(() => {
      keep(list.filter((kept) => kept.id !== favorite.id));
      setRemoved(label(favorite));
    });
    // La ligne vient de disparaître : le clavier va à la phrase qui le dit.
    status.current?.focus();
  };
  return (
    <details className="catalogue-favorites">
      <summary>{t.title} ({list.length})</summary>
      {list.length === 0 && <p className="hint">{t.none}</p>}
      <p ref={status} role="status" tabIndex={-1} className={removed ? "hint" : "sr-only"}>{removed && t.removed(removed)}</p>
      {failed && <p role="alert" className="notice notice-warn">{t.notKept}</p>}
      <ul>
        {list.map((favorite) => (
          <li key={favorite.id}>
            <button type="button" className="favorite-open" onClick={() => onOpen(moved[favorite.id] ?? favorite.id)}>
              <ShapeIcon category={favorite.category} />
              <strong>{label(favorite)}</strong>
              <span>{refugeLabels.categories[favorite.category]} · {catalogueTexts.coordinates(favorite.lat, favorite.lng)}</span>
              {gone(favorite.id) && <span className="catalogue-gone">{t.gone}</span>}
            </button>
            <button type="button" className="button button-quiet button-petit" data-tone="danger" aria-label={t.removeNamed(label(favorite))} onClick={() => remove(favorite)}>{t.remove}</button>
          </li>
        ))}
      </ul>
    </details>
  );
}
