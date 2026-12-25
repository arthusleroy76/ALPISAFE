"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { mountHome } from "./home-controller";
import { mountMotion } from "./motion";

/** Fil rouge fixe, posé sur les courbes de niveau quand la 3D n'est pas là (en pourcentage de l'écran). */
const STILL_THREAD = "M74 12C64 22 86 33 77 45S54 54 62 68S78 86 58 100";

export function HomeExperience({ backdrop, children }: { backdrop: ReactNode; children: ReactNode }) {
  const root = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const stopScene = mountHome(root.current!);
    const stopMotion = mountMotion(root.current!);
    return () => {
      stopMotion();
      stopScene();
    };
  }, []);

  return (
    <>
      <div ref={root} className="accueil" data-scene="pending">
        <div className="scene" aria-hidden="true">
          {backdrop}
          <svg className="hero-thread" viewBox="0 0 100 100" preserveAspectRatio="none" focusable="false">
            <path className="fil-halo" d={STILL_THREAD} />
            <path className="fil-lueur" d={STILL_THREAD} />
            <path className="fil-coeur" d={STILL_THREAD} />
          </svg>
          <div className="scene-3d" />
        </div>
        {children}
      </div>
      {/* Hors de l'accueil : la source reste visible au-dessus du pied de page. */}
      <p className="hero-credit">
        Relief accentué © <a href="https://mapterhorn.com/attribution">Mapterhorn</a> · Fil rouge illustratif, pas un itinéraire · Météo illustrative, pas la météo réelle
      </p>
    </>
  );
}
