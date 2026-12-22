import { orientationsText, roseSectors, type Compass } from "@/domain/routes/orientations";

/** Rose des orientations écrites par la source ; sans orientation, une phrase seulement, jamais de rose vide. */
export function OrientationRose({ orientations }: { orientations: readonly Compass[] }) {
  const text = orientationsText(orientations);
  if (orientations.length === 0) return <p className="hint">{text}</p>;
  return (
    <p className="route-rose">
      <svg viewBox="0 0 100 100" width="64" height="64" aria-hidden="true" focusable="false" data-testid="orientation-rose">
        {roseSectors(orientations).map((sector) => (
          <path key={sector.direction} d={sector.path} data-direction={sector.direction} data-on={sector.on} fill={sector.on ? "currentColor" : "none"} stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round" />
        ))}
        {(["N", "E", "S", "W"] as const).map((letter, index) => {
          const [x, y] = roseSectors([])[index * 2].label.split(" ");
          return <text key={letter} x={x} y={y} fontSize="11" textAnchor="middle" dominantBaseline="central" fill="currentColor">{letter}</text>;
        })}
      </svg>
      <span>{text}</span>
    </p>
  );
}
