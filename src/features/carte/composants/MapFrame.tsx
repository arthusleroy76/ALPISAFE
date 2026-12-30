"use client";

import { useRef, useState, type HTMLAttributes, type ReactNode, type RefObject } from "react";
import { MapOptions, type MapOptionsProps } from "@/features/carte/composants/MapOptions";
import { EnlargedMap, useEnlarged, type MapShown } from "@/features/carte/composants/useMapSize";
import { mapFrameTexts, type MapFrameWords } from "@/shared/i18n/fr-carte-cadre";

/** Agrandir, réduire, masquer, afficher : les mêmes mots et la même place sur toutes les cartes. */
export function MapBar({ size, onSize, options, words = mapFrameTexts, children }: {
  size: MapShown;
  onSize: (size: MapShown) => void;
  options: Omit<MapOptionsProps, "words">;
  words?: MapFrameWords;
  /** Un bouton propre à la carte, à gauche de la barre. */
  children?: ReactNode;
}) {
  const large = size === "large";
  return (
    <div className="map-bar-row" role="group" aria-label={words.group}>
      {children}
      {size !== "hidden" && (
        <>
          <MapOptions {...options} words={words} />
          <button type="button" className="button button-petit map-control" aria-label={large ? words.reduce : words.enlarge} onClick={() => onSize(large ? "normal" : "large")}>{large ? words.reduceShort : words.enlargeShort}</button>
        </>
      )}
      {!large && (
        // La clé garde le même bouton d'un état à l'autre : le focus ne se perd pas.
        <button key="hide" type="button" className="button button-petit map-control" aria-label={size === "hidden" ? words.show : words.hide} onClick={() => onSize(size === "hidden" ? "normal" : "hidden")}>{size === "hidden" ? words.show : words.hideShort}</button>
      )}
    </div>
  );
}

/** La taille d'une carte que la page garde elle-même (la carte est alors la page : son cadre est le sien). */
export function useMapFrame(frame: RefObject<HTMLElement | null>) {
  const [size, setSize] = useState<MapShown>("normal");
  useEnlarged(frame, size === "large", () => setSize("normal"));
  return { size, setSize };
}

/**
 * Le cadre d'une carte posée dans une page. La carte reste montée quand elle est masquée : son cadrage, sa
 * caméra et son tracé ne bougent pas. `size` et `onSize` : quand la page garde elle-même le choix.
 */
export function MapFrame({ options, words, size, onSize, className = "", bar, children, ...rest }: {
  options: Omit<MapOptionsProps, "words">;
  words?: MapFrameWords;
  size?: MapShown;
  onSize?: (size: MapShown) => void;
  bar?: ReactNode;
  children: ReactNode;
} & HTMLAttributes<HTMLElement>) {
  const frame = useRef<HTMLElement>(null);
  const [own, setOwn] = useState<MapShown>("normal");
  const shown = size ?? own;
  const change = onSize ?? setOwn;
  useEnlarged(frame, shown === "large", () => change("normal"));
  return (
    <section
      {...rest} ref={frame} className={`map-cadre ${className}`} data-map-size={shown} data-status={options.ready ? "ready" : "loading"} {...mapData(options)}
    >
      <MapBar size={shown} onSize={change} options={options} words={words}>{bar}</MapBar>
      <div className="map-cadre-corps" inert={shown === "hidden"}><EnlargedMap value={shown === "large"}>{children}</EnlargedMap></div>
    </section>
  );
}

/** La caméra écrite sur le cadre, pour les parcours. */
export const mapData = ({ view, mode }: Pick<MapOptionsProps, "view" | "mode">) => ({
  "data-center": `${view.lat.toFixed(4)}, ${view.lng.toFixed(4)}`,
  "data-zoom": view.zoom.toFixed(2),
  "data-bearing": String(Math.round(view.bearing ?? 0)),
  "data-pitch": String(Math.round(view.pitch ?? 0)),
  "data-mode": mode,
});
