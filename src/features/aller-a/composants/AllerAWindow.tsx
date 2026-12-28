"use client";

import Link from "next/link";
import { useEffect, useId, useMemo, useRef, useState, type KeyboardEvent } from "react";
import { PANEL_PARAM, PANEL_SHOW_EVENT, panelHref, parsePanelTab } from "@/features/carte/logique/panel-tab";
import { destinations, outingDestinations } from "@/features/aller-a/logique/destinations";
import { search } from "@/features/aller-a/logique/search";
import { reloadOutings, useSavedOutings } from "@/features/preparation-sorties/donnees/outing-store";
import { frAllerA } from "@/shared/i18n/fr-aller-a";
import { providers } from "@/shared/providers";
import { useStoredValue } from "@/shared/stockage/browser-store";
import { parseSlash, SLASH_KEY } from "./preference";
import "./aller-a.css";

const t = frAllerA;

const ENABLED = {
  weather: providers.weather.enabled,
  catalogue: providers.catalogue.enabled,
  refuges: providers.refuges.enabled,
  accounts: providers.accounts.enabled,
  conditions: providers.hubeau.enabled || providers.weather.enabled,
  radar: providers.rainviewer.enabled,
};

/** La fenêtre suit le clavier virtuel, qui ne réduit pas la hauteur de la page. */
function useVisibleHeight(box: React.RefObject<HTMLDialogElement | null>) {
  useEffect(() => {
    const viewport = window.visualViewport;
    if (!viewport) return;
    const follow = () => box.current?.style.setProperty("--aller-a-visible", `${viewport.height}px`);
    follow();
    viewport.addEventListener("resize", follow);
    return () => viewport.removeEventListener("resize", follow);
  }, [box]);
}

/** `webcams` vient du serveur, qui seul sait si la clé de Windy existe. */
export default function AllerAWindow({ onClose, webcams }: { onClose: () => void; webcams: boolean }) {
  const id = useId();
  const box = useRef<HTMLDialogElement>(null);
  const field = useRef<HTMLInputElement>(null);
  const results = useRef<HTMLDivElement>(null);
  /** Un appui commencé dans la fenêtre (sélection de texte, glissé) ne la ferme pas en finissant sur le voile. */
  const pressedVeil = useRef(false);
  const [query, setQuery] = useState("");
  const [active, setActive] = useState(0);
  const [slash, setSlash] = useStoredValue(SLASH_KEY, parseSlash);
  // Une sortie illisible ou un stockage muet : la liste reste vide, le groupe n'apparaît pas.
  const { outings } = useSavedOutings();
  const index = useMemo(() => destinations({ ...ENABLED, webcams }), [webcams]);
  const groups = useMemo(() => search([...index, ...outingDestinations(outings)], query), [index, outings, query]);
  const items = groups.flatMap((group) => group.items);
  const current = Math.min(active, items.length - 1);
  const optionId = (index: number) => `${id}-option-${index}`;
  useVisibleHeight(box);

  useEffect(() => {
    box.current?.showModal();
    field.current?.focus();
    void reloadOutings();
  }, []);

  const close = () => box.current?.close();
  /** La page et l’onglet déjà ouverts ne changent pas d’adresse : le panneau de la carte doit alors se montrer, comme avec le menu. */
  const choose = (href: string) => {
    close();
    const panel = parsePanelTab(new URLSearchParams(location.search).get(PANEL_PARAM), providers.weather.enabled);
    if (location.pathname === "/fr/carte/outils" && href === panelHref(panel)) window.dispatchEvent(new Event(PANEL_SHOW_EVENT));
  };

  const move = (to: number) => {
    setActive(to);
    document.getElementById(optionId(to))?.scrollIntoView({ block: "nearest" });
  };
  const onKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (!items.length || event.nativeEvent.isComposing) return;
    if (event.key === "ArrowDown") move((current + 1) % items.length);
    else if (event.key === "ArrowUp") move((current - 1 + items.length) % items.length);
    else if (event.key === "Enter") document.getElementById(optionId(current))?.click();
    else return;
    event.preventDefault();
  };

  return (
    <dialog
      ref={box}
      className="aller-a"
      aria-labelledby={`${id}-title`}
      onClose={onClose}
      onPointerDown={(event) => {
        pressedVeil.current = event.target === box.current;
      }}
      onClick={(event) => pressedVeil.current && event.target === box.current && close()}
    >
      <div className="aller-a-inner">
        <div className="aller-a-head">
          <h2 id={`${id}-title`}>{t.title}</h2>
          <button type="button" className="button button-quiet" onClick={close}>{t.close}</button>
        </div>
        <div className="field">
          <label htmlFor={`${id}-field`}>{t.field}</label>
          <input
            ref={field}
            id={`${id}-field`}
            type="text"
            role="combobox"
            aria-expanded={items.length > 0}
            aria-controls={`${id}-list`}
            aria-autocomplete="list"
            aria-activedescendant={items.length ? optionId(current) : undefined}
            inputMode="search"
            enterKeyHint="go"
            autoComplete="off"
            autoCapitalize="none"
            spellCheck={false}
            value={query}
            onChange={(event) => {
              setQuery(event.target.value);
              setActive(0);
              if (results.current) results.current.scrollTop = 0;
            }}
            onKeyDown={onKeyDown}
          />
        </div>
        <p role="status" className="sr-only">{query.trim() ? t.count(items.length) : ""}</p>
        <div ref={results} className="aller-a-results">
          <div id={`${id}-list`} role="listbox" aria-label={t.results}>
            {groups.map((group) => (
              <div key={group.id} role="group" aria-labelledby={`${id}-${group.id}`}>
                <p id={`${id}-${group.id}`} role="presentation" className="aller-a-group">{t.groups[group.id]}</p>
                {group.items.map((item) => {
                  const index = items.indexOf(item);
                  return (
                    <Link
                      key={item.href}
                      id={optionId(index)}
                      role="option"
                      aria-selected={index === current}
                      tabIndex={-1}
                      href={item.href}
                      prefetch={false}
                      onPointerMove={() => setActive(index)}
                      onClick={() => choose(item.href)}
                    >
                      {item.title}
                    </Link>
                  );
                })}
              </div>
            ))}
          </div>
          {!items.length && (
            <div className="aller-a-empty">
              <p>{t.empty}</p>
              <Link className="button" href="/fr/outils" prefetch={false} onClick={close}>{t.allTools}</Link>
            </div>
          )}
        </div>
        <label className="aller-a-slash">
          <input type="checkbox" checked={slash} onChange={(event) => setSlash(event.target.checked)} />
          {t.slashKey}
        </label>
      </div>
    </dialog>
  );
}
