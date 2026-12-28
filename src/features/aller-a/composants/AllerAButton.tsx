"use client";

import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { useStoredValue } from "@/shared/stockage/browser-store";
import { deferred } from "@/ui/composants/deferred";
import { Icon } from "@/ui/composants/Icon";
import { parseSlash, SLASH_KEY } from "./preference";

/** La fenêtre et son index n'arrivent qu'à la première ouverture. */
const windowCode = deferred(() => import("./AllerAWindow"));

const WRITING = 'textarea, select, [contenteditable]:not([contenteditable="false"]), input:not([type="button"], [type="checkbox"], [type="radio"], [type="range"], [type="submit"], [type="reset"], [type="file"])';

/** Le libellé vient de l’en-tête, rendu au serveur : le dictionnaire reste hors du paquet de chaque page. */
export function AllerAButton({ label }: { label: string }) {
  const pathname = usePathname();
  const [openedOn, setOpenedOn] = useState<string | null>(null);
  const button = useRef<HTMLButtonElement>(null);
  const [slash] = useStoredValue(SLASH_KEY, parseSlash);
  // Un retour en arrière change de page sous la fenêtre : elle ne la suit pas.
  if (openedOn !== null && openedOn !== pathname) setOpenedOn(null);
  const open = openedOn === pathname;
  const { module, status } = windowCode.use(open);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      const command = (event.ctrlKey || event.metaKey) && !event.altKey && event.key.toLowerCase() === "k";
      const bare = slash && event.key === "/" && !event.ctrlKey && !event.metaKey && !event.altKey;
      if ((!command && !bare) || event.defaultPrevented || event.repeat) return;
      // Jamais pendant qu'on écrit, ni par-dessus une autre fenêtre.
      if ((event.target instanceof Element && event.target.closest(WRITING)) || document.querySelector("dialog:modal")) return;
      event.preventDefault();
      setOpenedOn(location.pathname);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [slash]);

  const close = () => {
    setOpenedOn(null);
    button.current?.focus();
  };

  return (
    <>
      <button
        ref={button}
        type="button"
        className="aller-a-open"
        aria-haspopup="dialog"
        aria-keyshortcuts={slash ? "Control+K Meta+K /" : "Control+K Meta+K"}
        onPointerEnter={windowCode.preload}
        onPointerDown={windowCode.preload}
        onFocus={windowCode.preload}
        onClick={() => setOpenedOn(pathname)}
      >
        <Icon name="search" />
        <span>{label}</span>
      </button>
      {module ? <module.default onClose={close} /> : open && <div className="aller-a-wait">{status}</div>}
    </>
  );
}
