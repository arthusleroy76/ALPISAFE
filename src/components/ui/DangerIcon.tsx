/**
 * Pictogramme du degré de danger (1 à 5), dessiné pour AlpiSafe : cinq barres de hauteur croissante, autant
 * pleines que le degré. Teintes de l'échelle européenne à partir de 2 (jaune, orange, rouge, rouge sombre), contour
 * à l'encre ; le degré 1 reste à l'encre, jamais de vert : ce n'est pas un feu vert. Le degré est déjà écrit en
 * toutes lettres à côté, le dessin est décoratif.
 */
const HEIGHTS = [4, 6.5, 9, 11.5, 14];

export function DangerIcon({ level }: { level: number | null }) {
  if (level === null || level < 1 || level > 5) return null;
  return (
    <svg className="danger-icon" viewBox="0 0 20 16" width="1.1em" height="0.9em" aria-hidden="true" focusable="false">
      {HEIGHTS.map((height, i) => (
        <rect key={i} x={0.5 + i * 4} y={15 - height} width={3} height={height} rx={0.6}
          fill={i < level ? "currentColor" : "none"} className={i < level && level > 1 ? `risk-d${level}` : undefined} stroke="currentColor" strokeWidth={1} />
      ))}
    </svg>
  );
}
