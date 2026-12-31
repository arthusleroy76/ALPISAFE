/** Pictogrammes des itinéraires : dessinés pour AlpiSafe, trait de 1,5. Toujours accompagnés de leur texte. */
const ROUTE_PATHS = {
  skiTouring: "M3 19l18-5M10.5 5.5a1.5 1.5 0 1 0 3 0 1.5 1.5 0 0 0-3 0M12 8l-2.5 5 3.5 2.5M12 9l4.5 2M17 6l1.5 12",
  mountaineering: "M2.5 20l6-11 3.5 6 2.5-4 7 9zM8.5 9L7 6.5",
  hiking: "M11.5 4.5a1.5 1.5 0 1 0 3 0 1.5 1.5 0 0 0-3 0M13 8l-2.5 4 3 2.5 1 5.5M10.5 12l-3 7.5M13 8.5l3 2.5M17.5 8v12",
  climbing: "M5 21V9l4-5 6 2 4 6v9M9 21v-6h5v6M10 11h4",
  iceClimbing: "M4 4h16M6 4v8l1.5 6L9 12V4M11 4v11l1.5 5 1.5-5V4M16 4v6l1 4 1-4V4",
  snowshoe: "M12 3c3 0 4 3 4 6.5S15 15 12 15s-4-2-4-5.5S9 3 12 3zM12 15v6M9 7h6M9 10h6",
  mountainBike: "M3 17a3.5 3.5 0 1 0 7 0 3.5 3.5 0 0 0-7 0M14 17a3.5 3.5 0 1 0 7 0 3.5 3.5 0 0 0-7 0M6.5 17l3-7h5l3.5 7M9.5 10l-1-2h-2M14.5 10l-1-3h2",
  viaFerrata: "M8 3v18M16 3v18M8 7h8M8 12h8M8 17h8",
  routeGeneric: "M6 20a2 2 0 1 0 0-.01M18 5a2 2 0 1 0 0-.01M8 19h6a3 3 0 0 0 0-6h-4a3 3 0 0 1 0-6h6",
  elevationMax: "M12 20V8M7 13l5-5 5 5M5 4h14",
  ascent: "M3 18l6-6 4 4 7-8M15 8h5v5",
  descent: "M3 6l6 6 4-4 7 8M15 16h5v-5",
  grade: "M4 18a8 8 0 1 1 16 0M12 18l4-6M4 18h16",
  summit: "M3 20L10 7l4 7 2-3 5 9zM10 7V3l3 1.5L10 6",
  hut: "M3.5 11L12 4l8.5 7M6 9.5V20h12V9.5M10 20v-5h4v5",
  start: "M12 21s-6-5.5-6-10a6 6 0 1 1 12 0c0 4.5-6 10-6 10zM12 8.5a2.5 2.5 0 1 0 0 5 2.5 2.5 0 0 0 0-5z",
} as const;

const PATHS = {
  ...ROUTE_PATHS,
  plus: "M12 5v14M5 12h14",
  minus: "M5 12h14",
  rotateLeft: "M4 9a8 8 0 1 1 1.5 7.5M4 4v5h5",
  rotateRight: "M20 9a8 8 0 1 0-1.5 7.5M20 4v5h-5",
  tiltUp: "M4 18h16M7 13l5-6 5 6",
  tiltDown: "M4 6h16M7 11l5 6 5-6",
  north: "M12 3l5 16-5-4-5 4z",
  target: "M12 3v4M12 17v4M3 12h4M17 12h4M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8z",
  upload: "M12 16V4M7 9l5-5 5 5M4 20h16",
  layers: "M12 3l9 5-9 5-9-5zM3 13l9 5 9-5",
  search: "M10.5 4a6.5 6.5 0 1 0 0 13 6.5 6.5 0 0 0 0-13zM15.5 15.5L20 20",
  panel: "M4 5h16v14H4zM10 5v14",
  up: "M6 14l6-6 6 6",
  down: "M6 10l6 6 6-6",
  arrowDown: "M12 4v16M6 14l6 6 6-6",
  themeAuto: "M12 3a9 9 0 1 0 0 18zM12 3a9 9 0 0 1 0 18",
  themeLight: "M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8zM12 2v3M12 19v3M2 12h3M19 12h3M5 5l2 2M17 17l2 2M19 5l-2 2M7 17l-2 2",
  themeDark: "M20 14.5A8.5 8.5 0 0 1 9.5 4 8.5 8.5 0 1 0 20 14.5z",
} as const;

export type IconName = keyof typeof PATHS;

export function Icon({ name, size = 20 }: { name: IconName; size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={name in ROUTE_PATHS ? 1.5 : 1.8} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
      <path d={PATHS[name]} />
    </svg>
  );
}
