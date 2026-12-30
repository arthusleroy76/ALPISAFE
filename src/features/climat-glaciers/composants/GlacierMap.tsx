"use client";

import { useCallback, useEffect, useRef, useState, type ComponentType } from "react";
import type { frPages } from "@/shared/i18n/fr-pages-outils";
import { FRAME_EVENT, rowButtonId, type FramedGlacier } from "./frame-request";
import { useHydrated } from "@/shared/hooks/useHydrated";
import type { GlacierMapViewProps } from "./GlacierMapView";

export type GlacierMapTexts = (typeof frPages)["glaciersSuissesPage"]["map"];

/**
 * La section carte de la page : elle se charge d'office, après le texte. Seuls le fond, le relief et les contours
 * servis par le site sont demandés.
 */
export function GlacierMap({ texts: t }: { texts: GlacierMapTexts }) {
  const hydrated = useHydrated();
  const [View, setView] = useState<ComponentType<GlacierMapViewProps> | null>(null);
  const [state, setState] = useState<"loading" | "failed">("loading");
  /** Après un échec, le bouton « Réessayer » reste jusqu'à l'arrivée de la carte. */
  const [retried, setRetried] = useState(false);
  const [glacier, setGlacier] = useState<FramedGlacier | null>(null);
  const root = useRef<HTMLDivElement>(null);

  // Un `import` à la main, et non `next/dynamic` : hors ligne, l'échec s'écrit ici au lieu de faire tomber la page.
  const load = useCallback((asked: boolean) => {
    import("./GlacierMapView").then(
      (module) => {
        // Le bouton disparaît : le clavier reste dans la section, sauf s'il est déjà parti ailleurs.
        const active = document.activeElement;
        if (asked && (active === document.body || root.current?.contains(active))) root.current?.focus({ preventScroll: true });
        setView(() => module.GlacierMapView);
      },
      (error: unknown) => {
        console.warn("Carte des glaciers indisponible", error);
        setState("failed");
        setRetried(true);
      },
    );
  }, []);

  useEffect(() => load(false), [load]);

  useEffect(() => {
    const frame = (event: Event) => {
      // Un objet neuf à chaque demande : redemander le même glacier après avoir déplacé la carte la recadre.
      const { detail } = event as CustomEvent<FramedGlacier>;
      setGlacier({ ...detail, bounds: [detail.bounds[0], detail.bounds[1]] });
      load(true);
      root.current?.scrollIntoView({ block: "nearest" });
      root.current?.focus({ preventScroll: true });
    };
    window.addEventListener(FRAME_EVENT, frame);
    return () => window.removeEventListener(FRAME_EVENT, frame);
  }, [load]);

  const backToRow = () => {
    const button = document.getElementById(rowButtonId(glacier!.id));
    button?.scrollIntoView({ block: "center" });
    button?.focus({ preventScroll: true });
  };

  return (
    <div ref={root} tabIndex={-1} role="group" aria-label={t.sectionName} className="glacier-section">
      {/* Toujours présent : une annonce n'est lue que si sa zone existait avant le texte. */}
      <p role="status" className="glacier-choisi">{glacier && `${t.chosen} ${glacier.name}`}</p>
      {glacier && (
        <p>
          <button type="button" className="button button-quiet" onClick={backToRow}>{t.backToRow}</button>
        </p>
      )}
      {View ? (
        <View texts={t} target={glacier?.bounds ?? null} />
      ) : (
        <>
          <p>{t.intro}</p>
          {state === "failed" && <p role="alert" className="notice notice-warn">{t.failed}</p>}
          {retried ? (
            <p>
              <button type="button" className="button button-primary" data-tone={state === "failed" ? "moyen" : undefined} aria-disabled={state === "loading" || undefined} onClick={state === "loading" ? undefined : () => {
                setState("loading");
                load(true);
              }}>{state === "loading" ? t.loading : t.retry}</button>
            </p>
          ) : (
            hydrated && <p role="status">{t.loading}</p>
          )}
          <noscript><p>{t.noScript}</p></noscript>
        </>
      )}
      <p className="hint">{t.source} {t.limit}</p>
    </div>
  );
}
