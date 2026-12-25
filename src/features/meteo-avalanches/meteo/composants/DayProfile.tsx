import type { Hour } from "@/features/meteo-avalanches/meteo/logique/forecast";
import { formatWhole } from "@/features/meteo-avalanches/meteo/logique/forecast";
import type { SlotCopy } from "@/features/preparation-sorties/logique/parcours/prep";
import { fr } from "@/shared/i18n/fr";

const t = fr.prepare.weather;
const WIDTH = 240;
const HEIGHT = 100;
const STEP_M = 500;

/** Un trait par heure connue ; il s'interrompt là où la valeur manque, rien n'est relié par-dessus un trou. */
function hourly(hours: Hour[], dayStart: number, y: (value: number) => number): string {
  let path = "";
  let open = false;
  for (const hour of hours) {
    if (hour.freezing === null) {
      open = false;
      continue;
    }
    const x = ((hour.time - dayStart) / 3600) * (WIDTH / 24) + WIDTH / 48;
    const point = `${x.toFixed(1)} ${y(hour.freezing).toFixed(1)}`;
    path += open ? `L${point}` : `M${point}h.01`;
    open = true;
  }
  return path;
}

/** La copie ne garde que le plus bas et le plus haut de chaque créneau : on ne dessine rien d'autre. */
function ranges(slots: SlotCopy[], y: (value: number) => number): string {
  return slots.map((slot, i) => {
    if (slot.lowestFreezing === null || slot.highestFreezing === null) return "";
    const x = (i + 0.5) * (WIDTH / 4);
    const [low, high] = [y(slot.lowestFreezing), y(slot.highestFreezing)];
    return `M${x} ${high}V${low}M${x - 8} ${high}h16M${x - 8} ${low}h16`;
  }).join("");
}

export function DayProfile({ slots, hours, dayStart, elevation }: { slots: SlotCopy[]; hours: Hour[] | null; dayStart: number; elevation: number | null }) {
  const known = (hours ? hours.map((hour) => hour.freezing) : slots.flatMap((slot) => [slot.lowestFreezing, slot.highestFreezing])).filter((value) => value !== null);
  if (!known.length) return <p className="hint prep-profile-none">{t.profileNone}</p>;
  const values = elevation === null ? known : [...known, elevation];
  const bottom = Math.floor((Math.min(...values) - 100) / STEP_M) * STEP_M;
  const top = Math.ceil((Math.max(...values) + 100) / STEP_M) * STEP_M;
  const y = (value: number) => HEIGHT - ((value - bottom) / (top - bottom)) * HEIGHT;
  const marks = [top, (top + bottom) / 2, bottom];

  return (
    <figure className="prep-profile">
      <figcaption><strong>{t.profile}</strong> <span>{[hours ? "" : t.profileCopy, elevation === null ? "" : t.profileModel(formatWhole(elevation))].filter(Boolean).join(" ")}</span></figcaption>
      <div className="prep-plot" aria-hidden="true">
        {marks.map((value, i) => <span key={value} className="prep-scale" style={{ top: `${i * 50}%` }}>{formatWhole(value)} m</span>)}
        <svg viewBox={`0 0 ${WIDTH} ${HEIGHT}`} preserveAspectRatio="none" focusable="false">
          {[0, 50, 100].map((line) => <path key={line} className="prep-grid-line" d={`M0 ${line}H${WIDTH}`} />)}
          {[60, 120, 180].map((line) => <path key={line} className="prep-grid-line" d={`M${line} 0V${HEIGHT}`} />)}
          {elevation !== null && <path className="prep-model-line" d={`M0 ${y(elevation)}H${WIDTH}`} />}
          <path className="prep-freezing" d={hours ? hourly(hours, dayStart, y) : ranges(slots, y)} />
        </svg>
      </div>
    </figure>
  );
}
