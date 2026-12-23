import type { PrepState } from "@/domain/prepare/states";

/** Hauteur de chaque point sur le trait, en pixels : l'itinéraire monte et descend. */
export const TRAIL_Y = [22, 14, 24, 17, 26, 18];
export const TRAIL_PATH = "M50 22C72 25 84 12 106 15S136 15 150 14C172 13 178 27 205 26S232 24 250 24C270 24 281 12 305 15S332 17 350 17C372 17 380 30 404 28S434 27 450 26C475 25 488 13 515 16S538 18 550 18";

/** Cinq formes différentes : la couleur seule ne dit jamais un état. */
export function Sign({ state }: { state: PrepState }) {
  return (
    <svg className="prep-sign" data-state={state} width="18" height="18" viewBox="0 0 18 18" aria-hidden="true" focusable="false">
      {state === "jamais" && <circle cx="9" cy="9" r="3.5" fill="var(--sign-back, var(--as-bg))" stroke="currentColor" strokeWidth="1" />}
      {(state === "ouverte" || state === "plus-tard") && <circle cx="9" cy="9" r="6" fill="var(--sign-back, var(--as-bg))" stroke="currentColor" strokeWidth="1.75" />}
      {state === "renseignee" && <circle cx="9" cy="9" r="6.5" fill="currentColor" />}
      {state === "verifiee" && (
        <>
          <circle cx="9" cy="9" r="8" fill="currentColor" />
          <path d="M5 9.4l2.7 2.6L13 6.4" fill="none" stroke="var(--sign-back, var(--as-bg))" strokeWidth="2" />
        </>
      )}
      {state === "a-revoir" && <path d="M9 1.5L16.5 9 9 16.5 1.5 9z" fill="var(--sign-back, var(--as-bg))" stroke="var(--as-warn)" strokeWidth="2.25" />}
    </svg>
  );
}

export function TrailLine() {
  return (
    <svg className="prep-line" viewBox="0 0 600 40" preserveAspectRatio="none" aria-hidden="true" focusable="false">
      <path d={TRAIL_PATH} fill="none" stroke="currentColor" strokeWidth="1.25" strokeDasharray="5 4" vectorEffect="non-scaling-stroke" />
    </svg>
  );
}

/** La place d'un point sur le trait : la même pour la grande barre et le tracé miniature. */
export const trailPoint = (index: number) => ({ left: `${((index + 0.5) / TRAIL_Y.length) * 100}%`, top: TRAIL_Y[index] });
