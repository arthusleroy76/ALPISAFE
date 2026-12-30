"use client";

import { useEffect, useRef } from "react";
import { flushSync } from "react-dom";
import { SAVED_PARAM, SHOW_FOLLOW_EVENT } from "@/features/carte/logique/panel-tab";

/** Arrivée par « Voir » du bandeau, d'une autre page ou de celle-ci : le détail de la sortie prend le focus. */
export function useShownFollow(...loaded: unknown[]) {
  const asked = useRef<string | null>(null);
  useEffect(() => {
    const show = () => {
      const target = asked.current && document.getElementById(`suivi-${asked.current}`);
      if (!target) return;
      target.focus();
      target.scrollIntoView({ block: "nearest" });
      asked.current = "";
    };
    asked.current ??= new URLSearchParams(location.search).get(SAVED_PARAM);
    show();
    const onAsked = (event: Event) => {
      asked.current = (event as CustomEvent<string>).detail;
      show();
    };
    window.addEventListener(SHOW_FOLLOW_EVENT, onAsked);
    return () => window.removeEventListener(SHOW_FOLLOW_EVENT, onAsked);
  // Relu quand la liste ou le suivi arrive : le détail n'est pas là au premier rendu.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, loaded);
}

/** Le bouton utilisé disparaît : le clavier va au bouton du suivi de la même sortie, sinon à son nom. */
export function keepKeyboard(id: string, change: () => void) {
  flushSync(change);
  const row = document.getElementById(`sortie-${id}`);
  (row?.querySelector<HTMLElement>("[data-follow-toggle]:enabled") ?? row?.querySelector<HTMLElement>("a, button"))?.focus();
}
