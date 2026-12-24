import { COMPASS_LABELS, orientationsText, roseSectors, type Compass } from "@/domain/routes/orientations";

/**
 * Rose des orientations écrites par la source ; sans orientation, une phrase seulement, jamais de rose vide.
 * `caption` : la phrase d'un bulletin, à la place de celle d'un itinéraire.
 */
export function OrientationRose({ orientations, caption }: { orientations: readonly Compass[]; caption?: string }) {
  const text = caption ?? orientationsText(orientations);
  if (orientations.length === 0) return <p className="hint">{text}</p>;
  const sectors = roseSectors(orientations);
  return (
    <p className="route-rose">
      <svg viewBox="0 0 100 100" width="80" height="80" aria-hidden="true" focusable="false" data-testid="orientation-rose">
        {sectors.map((sector) => (
          <path key={sector.direction} d={sector.path} data-direction={sector.direction} data-on={sector.on} fill={sector.on ? "currentColor" : "none"} stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round" />
        ))}
        {sectors.filter((_, index) => index % 2 === 0).map(({ direction, label }) => {
          const [x, y] = label.split(" ");
          return <text key={direction} x={x} y={y} fontSize="14" textAnchor="middle" dominantBaseline="central" fill="currentColor">{COMPASS_LABELS[direction]}</text>;
        })}
      </svg>
      <span>{text}</span>
    </p>
  );
}
