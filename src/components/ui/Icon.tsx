const PATHS = {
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
  panel: "M4 5h16v14H4zM10 5v14",
  up: "M6 14l6-6 6 6",
  down: "M6 10l6 6 6-6",
  themeAuto: "M12 3a9 9 0 1 0 0 18zM12 3a9 9 0 0 1 0 18",
  themeLight: "M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8zM12 2v3M12 19v3M2 12h3M19 12h3M5 5l2 2M17 17l2 2M19 5l-2 2M7 17l-2 2",
  themeDark: "M20 14.5A8.5 8.5 0 0 1 9.5 4 8.5 8.5 0 1 0 20 14.5z",
  arrow: "M5 12h14M13 6l6 6-6 6",
} as const;

export type IconName = keyof typeof PATHS;

export function Icon({ name, size = 20 }: { name: IconName; size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
      <path d={PATHS[name]} />
    </svg>
  );
}
