"use client";

import { usePathname } from "next/navigation";
import { useEffect, useRef, useState, type ComponentType } from "react";
import { useStoredValue } from "@/shared/stockage/browser-store";
import { Icon } from "@/ui/composants/Icon";
import { parseSlash, SLASH_KEY } from "./preference";

type Window = ComponentType<{ onClose: () => void; webcams: boolean }>;
/** Les textes viennent de l’en-tête, rendu au serveur : le dictionnaire reste hors du paquet de chaque page. */
type Texts = { button: string; loading: string; failed: string; retry: string; close: string };

/** La fenêtre et son index arrivent au survol, au toucher ou au focus du bouton, sinon à l’ouverture. Un échec se redemande. */
let pending: Promise<Window> | null = null;
const load = () => (pending ??= import("./AllerAWindow").then(
  (module) => module.default,
  (error: unknown) => {
    pending = null;
    throw error;
  },
));
const preload = () => void load().catch(() => {});

/** L’accueil garde ses boutons sans mouvement : là, « Aller à » ne porte pas les classes du système. */
const HOME = "/fr";

const WRITING = 'textarea, select, [contenteditable]:not([contenteditable="false"]), input:not([type="button"], [type="checkbox"], [type="radio"], [type="range"], [type="submit"], [type="reset"], [type="file"])';

export function AllerAButton({ texts, webcams }: { texts: Texts; webcams: boolean }) {
  const pathname = usePathname();
  const [openedOn, setOpenedOn] = useState<string | null>(null);
  // Une fonction comme état : `useState` l’appellerait, d’où l’objet autour.
  const [arrived, setArrived] = useState<{ View: Window } | null>(null);
  const [failed, setFailed] = useState(false);
  const button = useRef<HTMLButtonElement>(null);
  const [slash] = useStoredValue(SLASH_KEY, parseSlash);
  // Un retour en arrière change de page sous la fenêtre : elle ne la suit pas.
  if (openedOn !== null && openedOn !== pathname) setOpenedOn(null);
  const open = openedOn === pathname;
  const waiting = open && !arrived;
  const home = pathname === HOME;

  useEffect(() => {
    if (!waiting || failed) return;
    let live = true;
    load().then(
      (View) => live && setArrived({ View }),
      (error: unknown) => {
        console.warn("Recherche non chargée", error);
        if (live) setFailed(true);
      },
    );
    return () => {
      live = false;
    };
  }, [waiting, failed]);

  const close = () => {
    setOpenedOn(null);
    setFailed(false);
    button.current?.focus();
  };

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      // Tant que la fenêtre n’est pas là, Échap ferme l’encart ; ensuite, la fenêtre s’en charge.
      if (waiting && event.key === "Escape") return close();
      const command = (event.ctrlKey || event.metaKey) && !event.altKey && !event.shiftKey && event.key.toLowerCase() === "k";
      const bare = slash && event.key === "/" && !event.ctrlKey && !event.metaKey && !event.altKey;
      if ((!command && !bare) || event.defaultPrevented || event.repeat) return;
      // Jamais pendant qu’on écrit, ni par-dessus une autre fenêtre.
      if ((event.target instanceof Element && event.target.closest(WRITING)) || document.querySelector("dialog:modal")) return;
      event.preventDefault();
      setOpenedOn(location.pathname);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  return (
    <>
      <button
        // Un bouton neuf en arrivant sur l’accueil ou en le quittant : un retour en arrière sous la souris y laisserait le contour liquide.
        key={String(home)}
        ref={button}
        type="button"
        className={home ? "aller-a-open" : "button button-rond aller-a-open"}
        aria-haspopup="dialog"
        aria-keyshortcuts={slash ? "Control+K Meta+K /" : "Control+K Meta+K"}
        onPointerEnter={preload}
        onPointerDown={preload}
        onFocus={preload}
        onClick={() => (open ? close() : setOpenedOn(pathname))}
      >
        <Icon name="search" />
        <span>{texts.button}</span>
      </button>
      {open && arrived && <arrived.View onClose={close} webcams={webcams} />}
      {waiting && (
        <div className="aller-a-wait">
          <p key={String(failed)} role={failed ? "alert" : "status"}>{failed ? texts.failed : texts.loading}</p>
          {failed && (
            <button
              type="button"
              className="button" data-tone="moyen"
              onClick={() => {
                button.current?.focus();
                setFailed(false);
              }}
            >
              {texts.retry}
            </button>
          )}
          <button type="button" className="button button-quiet" onClick={close}>{texts.close}</button>
        </div>
      )}
    </>
  );
}
