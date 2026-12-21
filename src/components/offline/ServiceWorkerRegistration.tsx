"use client";

import { useEffect } from "react";

/**
 * Enregistre `public/sw.js`, une fois la page chargée et le navigateur inactif : l'installation va
 * chercher la page de repli et son JavaScript (voir `sw.js`), une charge qui ne doit jamais entrer en
 * concurrence avec le chargement de la page en cours. Rien d'affiché : une installation qui échoue
 * (navigateur sans service worker, navigation privée) laisse simplement le site fonctionner en ligne
 * comme avant, sans repli hors ligne.
 */
export function ServiceWorkerRegistration() {
  useEffect(() => {
    if (!("serviceWorker" in navigator)) return;
    const register = () => {
      navigator.serviceWorker.register("/sw.js", { scope: "/", updateViaCache: "none" }).catch(() => {});
    };
    const idle = (callback: () => void) => {
      const withIdle = window as Window & { requestIdleCallback?: (callback: () => void, options: { timeout: number }) => number };
      if (withIdle.requestIdleCallback) withIdle.requestIdleCallback(callback, { timeout: 4000 });
      else window.setTimeout(callback, 3000);
    };
    const whenLoaded = () => idle(register);
    if (document.readyState === "complete") whenLoaded();
    else {
      window.addEventListener("load", whenLoaded, { once: true });
      return () => window.removeEventListener("load", whenLoaded);
    }
  }, []);
  return null;
}
