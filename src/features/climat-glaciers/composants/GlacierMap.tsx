"use client";

import { useCallback, useEffect, useRef, useState, type ComponentType } from "react";
import type { frPages } from "@/shared/i18n/fr-pages-outils";
import type { Bounds } from "@/shared/trace/stats";
import { FRAME_EVENT } from "./frame-request";
import { useHydrated } from "./useHydrated";
import type { GlacierMapViewProps } from "./GlacierMapView";

export type GlacierMapTexts = (typeof frPages)["glaciersSuissesPage"]["map"];

/** La section carte de la page : rien de MapLibre ni des contours ne part avant qu'on la demande. */
export function GlacierMap({ texts: t }: { texts: GlacierMapTexts }) {
  const hydrated = useHydrated();
  const [View, setView] = useState<ComponentType<GlacierMapViewProps> | null>(null);
  const [state, setState] = useState<"idle" | "loading" | "failed">("idle");
  const [target, setTarget] = useState<Bounds | null>(null);
  const root = useRef<HTMLDivElement>(null);

  // Un `import` à la main, et non `next/dynamic` : hors ligne, l'échec s'écrit ici au lieu de faire tomber la page.
  const load = useCallback(() => {
    setState("loading");
    import("./GlacierMapView").then(
      (module) => {
        setView(() => module.GlacierMapView);
        // Le bouton disparaît : le clavier reste dans la section.
        root.current?.focus({ preventScroll: true });
      },
      (error: unknown) => {
        console.warn("Carte des glaciers indisponible", error);
        setState("failed");
      },
    );
  }, []);

  useEffect(() => {
    const frame = (event: Event) => {
      // Une copie : redemander le même glacier après avoir déplacé la carte la recadre.
      const [southWest, northEast] = (event as CustomEvent<Bounds>).detail;
      setTarget([southWest, northEast]);
      load();
      root.current?.scrollIntoView({ block: "nearest" });
      root.current?.focus({ preventScroll: true });
    };
    window.addEventListener(FRAME_EVENT, frame);
    return () => window.removeEventListener(FRAME_EVENT, frame);
  }, [load]);

  return (
    <div ref={root} tabIndex={-1} className="glacier-section">
      {View ? (
        <View texts={t} target={target} />
      ) : (
        <>
          <p>{t.intro}</p>
          {state === "failed" && <p role="alert" className="notice notice-warn">{t.failed}</p>}
          <p>
            <button type="button" className="button button-primary" disabled={!hydrated || state === "loading"} onClick={load}>
              {state === "loading" ? t.loading : state === "failed" ? t.retry : t.show}
            </button>
          </p>
          <noscript><p>{t.noScript}</p></noscript>
        </>
      )}
      <p className="hint">{t.source} {t.limit}</p>
    </div>
  );
}
