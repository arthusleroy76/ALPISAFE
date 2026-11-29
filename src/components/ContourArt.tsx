import data from "@/design/hero-contours.json";

/** Courbes de niveau réelles calculées à partir d'un modèle de terrain : une illustration, pas une carte. */
export function ContourArt({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox={`0 0 ${data.width} ${data.height}`} preserveAspectRatio="xMidYMid slice" aria-hidden="true" focusable="false">
      {data.levels.map((level) => (
        <path key={level.ele} d={level.d} fill="none" stroke={level.major ? "var(--as-map-contour-strong)" : "var(--as-map-contour)"} strokeWidth={level.major ? 1.4 : 0.8} />
      ))}
    </svg>
  );
}

export const CONTOUR_CAPTION = `Courbes de niveau tous les ${data.interval} m ${data.place}. ${data.source}.`;
