"use client";

import dynamic from "next/dynamic";
import { useEffect, useId, useRef, useState, type ReactNode, type RefObject } from "react";
import type { MapApi, MapView } from "@/features/carte/composants/MapCanvas";
import type { MapHome } from "@/features/carte/logique/camera";
import type { ViewMode } from "@/features/carte/logique/view-mode";
import { mapFrameTexts, type MapFrameWords } from "@/shared/i18n/fr-carte-cadre";
import { Icon } from "@/ui/composants/Icon";
import "@/features/carte/options-carte.css";

export type MapOptionsProps = {
  api: RefObject<MapApi | null>;
  ready: boolean;
  view: MapView;
  mode: ViewMode;
  onMode: (mode: ViewMode) => void;
  /** Pourquoi la 3D est refusée : relief en panne ou non configuré. */
  refused: "down" | "off" | null;
  /** Vue de départ de cette carte, lue au moment du geste. */
  home: () => MapHome;
  words?: MapFrameWords;
};

const load = () => import("./MapSettings");
/** Sans ce repli, un code introuvable (réseau coupé) ferait tomber toute la carte. */
const Missing = ({ words = mapFrameTexts }: MapOptionsProps & { modeSwitch?: boolean }) => <p role="alert" className="map-options-note">{words.missing}</p>;
/** À la demande : les réglages ne pèsent qu'une fois le menu ouvert. Sans `loading`, l'attente masquerait toute la carte et ferait perdre sa place au clavier. */
export const MapSettings = dynamic(() => load().catch(() => ({ default: Missing })), { loading: () => null });
/** Au survol ou au focus du bouton : le menu s'ouvre déjà rempli. Un échec se dit à l'ouverture. */
export const preloadMapSettings = () => void load().catch(() => {});

/** Le bouton « Options » et son menu : Échap le ferme et rend le focus, un appui dehors aussi. */
export function MapOptions({ children, ...settings }: MapOptionsProps & { children?: ReactNode }) {
  const words = settings.words ?? mapFrameTexts;
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const id = useId();
  useEffect(() => {
    if (!open) return;
    const outside = (event: PointerEvent) => {
      if (!root.current?.contains(event.target as Node)) setOpen(false);
    };
    // En capture sur le document : le focus a pu quitter le menu, et une carte agrandie écoute aussi Échap.
    const escape = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      event.preventDefault();
      event.stopPropagation();
      setOpen(false);
      trigger.current?.focus();
    };
    document.addEventListener("pointerdown", outside);
    document.addEventListener("keydown", escape, true);
    return () => {
      document.removeEventListener("pointerdown", outside);
      document.removeEventListener("keydown", escape, true);
    };
  }, [open]);
  return (
    <div ref={root} className="map-options-wrap">
      <button ref={trigger} type="button" className="button button-petit map-control" onPointerEnter={preloadMapSettings} onFocus={preloadMapSettings} aria-expanded={open} aria-controls={id} aria-label={words.options} onClick={() => setOpen(!open)}><Icon name="layers" /><span>{words.optionsShort}</span></button>
      {open && (
        <div id={id} className="map-options" role="group" aria-label={words.options}>
          {children}
          <MapSettings {...settings} />
        </div>
      )}
    </div>
  );
}
