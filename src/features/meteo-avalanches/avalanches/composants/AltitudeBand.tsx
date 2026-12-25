import { elevationSide } from "@/features/meteo-avalanches/avalanches/logique/common";

/** Tranche d'altitude citée : au-dessus (haut plein), en dessous (bas plein) ou entre (milieu). Les mètres sont écrits à côté. */
const BANDS = { above: "M12 2L7.5 12h9z", below: "M7.5 12h9L21 22H3z", between: "M8.4 10h7.2l2.7 6H5.7z" } as const;

export function AltitudeBand({ elevation }: { elevation: string | null | undefined }) {
  const side = elevationSide(elevation);
  if (!side) return null;
  return (
    <svg className="risk-altitude" data-side={side} width="24" height="24" viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      <path d="M12 2L3 22h18z" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round" />
      <path d={BANDS[side]} fill="currentColor" />
    </svg>
  );
}
