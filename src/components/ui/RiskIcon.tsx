/**
 * Pictogrammes d'évaluation (problèmes avalancheux, cotations, signes observés), dessinés pour AlpiSafe : même main
 * que `Icon.tsx` (grille 24, trait 1,5, bouts ronds). Aucun dessin repris de camptocamp ni de l'EAWS.
 * Toujours accompagnés de leur texte. La situation favorable et « pas de problème marqué » n'en ont pas :
 * un dessin rassurant passerait pour un feu vert.
 */
export const PROBLEM_PATHS = {
  new_snow: "M12 3v12M6.8 6l10.4 6M17.2 6L6.8 12M4 20h16",
  wind_slab: "M3 7h10a2.2 2.2 0 1 0-2.2-2.2M3 11h15a2.2 2.2 0 1 1-2.2 2.2M3 20c5 0 7-4.5 11-4.5 3 0 4 2.5 7 4.5z",
  persistent_weak_layers: "M3 5h18M3 19h18M4 14l2.5-4 2.5 4zM10 14l2.5-4 2.5 4zM16 14l2.5-4 2.5 4z",
  wet_snow: "M8 3c3 4 4.5 6.5 4.5 9a4.5 4.5 0 0 1-9 0c0-2.5 1.5-5 4.5-9zM17 11c2 2.7 3 4.4 3 6a3 3 0 0 1-6 0c0-1.6 1-3.3 3-6z",
  gliding_snow: "M3 8v12h16zM10 5l9 7M19.5 7.5V12H15",
  cornices: "M3 21V12c2-5 8-8 14-7 3 .5 5 3 4 6-1.5-1.5-3.5-1.5-5-.5h-5V21",
} as const;

export const RATING_PATHS = {
  global: "M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM6 16l4-7 3 4 2-2.5 3 5.5z",
  engagement: "M4 4v16M8 12h12M15 7l5 5-5 5",
  objective: "M4 3v18M9 5l4-1 1.5 3.5L11 9zM15 12l4 1 .5 4-4.5 .5zM9 14l2.5 2-1.5 3-2-1.5z",
  equipment: "M9.5 5a2.5 2.5 0 0 1 5 0v1a2.5 2.5 0 0 1-5 0zM10.5 8.5v7M13.5 8.5v7M9 18a3 3 0 0 1 6 0v1a3 3 0 0 1-6 0z",
  rockExposure: "M5 3v18M5 7h3M5 17h3M14 4v14M10 14l4 4.5 4-4.5",
  skiExposure: "M3 7l11 7v7M6 4l9 5.5M19 9v11M16 17l3 3 3-3",
  ski: "M5 5l14 15M19 5L5 20M3.5 6.5L6.5 3M17.5 3l3 3.5",
  ice: "M3 4h18M6 4l1.5 10L9 4M11 4l1.5 16L14 4M16 4l1 8 1-8",
  mixed: "M4 10c3-6 11-8 16-3l-6 1M13 5L8 21M7 16l4 1.5",
  rock: "M5 20l-2-7 5-8 8-1 5 8-3 8zM8 5l3 7-2 8M11 12l10 0",
  aid: "M12 2v4M12 6L7 21M12 6l5 15M10.5 11h3M9 15.5h6M7.5 20h9",
  hiking: "M7 3h6v8l6 3c1.5.8 2 2 2 4H5v-8zM5 21h16",
  snowshoe: "M12 2c4 0 6 3 6 7 0 5-3 7-5 9l-1 4-1-4c-2-2-5-4-5-9 0-4 2-7 6-7zM7 8h10M7.5 13h9",
  viaFerrata: "M3 13l18-8M5 12v9M19 6v9M12 9v6M9.5 17.5a2.5 2.5 0 1 0 5 0 2.5 2.5 0 0 0-5 0",
  mtbUp: "M2.5 17.5a3.5 3.5 0 1 0 7 0 3.5 3.5 0 0 0-7 0M14.5 17.5a3.5 3.5 0 1 0 7 0 3.5 3.5 0 0 0-7 0M6 17.5l4-5h5l3 5M9 9l6-6M10.5 3H15v4.5",
  mtbDown: "M2.5 17.5a3.5 3.5 0 1 0 7 0 3.5 3.5 0 0 0-7 0M14.5 17.5a3.5 3.5 0 1 0 7 0 3.5 3.5 0 0 0-7 0M6 17.5l4-5h5l3 5M9 3l6 6M15 4.5V9h-4.5",
} as const;

export const SIGN_PATHS = {
  signe: "M3 19h6l1.5-3 2 6 2-4.5 1.5 1.5h5M8.5 11a5 5 0 0 1 7 0M6 8a9 9 0 0 1 12 0M3.5 5a13 13 0 0 1 17 0",
  recente: "M6 5l2-2 2 2 2-2 2 2M7 8c0 4-3 8-4 13h18c-2-5-6-7-7-13M7.5 18l2-2.5 2 2.5M13 18.5l2-2.5 2 2.5",
  spontanee: "M3 9l12 12H3zM10 6l3 .5-.5 3 3 .5-.5 3 3 .5M16 4l4 4",
  declenchement: "M3 10l11 11H3zM14 4.5a1.5 1.5 0 1 0 3 0 1.5 1.5 0 0 0-3 0M14.5 8l-2 5 4 2M13 9l6 2M16 18l5-5",
} as const;

const PATHS: Record<string, string> = { ...PROBLEM_PATHS, ...RATING_PATHS, ...SIGN_PATHS };

export function RiskIcon({ name, size = 24 }: { name: string | undefined; size?: number }) {
  if (!name || !Object.hasOwn(PATHS, name)) return null;
  return (
    <svg className="risk-icon" data-picto={name} width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.5} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
      <path d={PATHS[name]} />
    </svg>
  );
}
