import type { PrepState } from "@/features/preparation-sorties/logique/parcours/states";

/** Hauteur de chaque point sur le trait, en pixels : l'itinéraire monte et descend. */
export const TRAIL_Y = [22, 14, 24, 17, 26, 18];
/** Un sentier de carte : segments inégaux, lacets serrés sur deux tronçons. Il passe par chacun des six points. */
export const TRAIL_PATH = "M50 22L66 25L80 23C92 24 112 30 116 27C119 24 101 23 103 20C105 17 123 19 125 16C127 13 117 12 124 10L138 11L150 14L164 11L196 17L204 22L233 20L250 24L268 29L289 27C301 28 316 32 319 29C322 26 303 25 305 22C307 19 326 21 328 18L337 15L350 17L371 13L386 16L419 13L428 21L450 26L468 30C482 31 506 35 510 32C514 29 492 28 495 25C498 22 518 25 521 22C524 19 510 17 520 16L550 18";

/** Cinq formes différentes : la couleur seule ne dit jamais un état. */
export function Sign({ state }: { state: PrepState }) {
  return (
    <svg className="prep-sign" data-state={state} width="18" height="18" viewBox="0 0 18 18" aria-hidden="true" focusable="false">
      {state === "jamais" && <circle cx="9" cy="9" r="3.5" fill="var(--sign-back, var(--as-bg))" stroke="currentColor" strokeWidth="1" />}
      {(state === "ouverte" || state === "plus-tard") && <circle cx="9" cy="9" r="6" fill="var(--sign-back, var(--as-bg))" stroke="currentColor" strokeWidth="1.75" />}
      {state === "renseignee" && <circle cx="9" cy="9" r="6.5" fill="currentColor" />}
      {state === "verifiee" && (
        <>
          {/* Couleurs en CSS : le vert d'une étape validée. */}
          <circle cx="9" cy="9" r="8" />
          <path d="M5 9.4l2.7 2.6L13 6.4" fill="none" strokeWidth="2" />
        </>
      )}
      {state === "a-revoir" && <path d="M9 1.5L16.5 9 9 16.5 1.5 9z" fill="var(--sign-back, var(--as-bg))" stroke="var(--as-warn)" strokeWidth="2.25" />}
    </svg>
  );
}

export function TrailLine() {
  return (
    <svg className="prep-line" viewBox="0 0 600 40" preserveAspectRatio="none" aria-hidden="true" focusable="false">
      <path d={TRAIL_PATH} fill="none" stroke="currentColor" strokeWidth="1.5" strokeDasharray="5 3" strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
    </svg>
  );
}

/** La place d'un point sur le trait : la même pour la grande barre et le tracé miniature. */
export const trailPoint = (index: number) => ({ left: `${((index + 0.5) / TRAIL_Y.length) * 100}%`, top: TRAIL_Y[index] });
