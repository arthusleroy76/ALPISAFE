import type { SlotCopy, SlotId } from "@/features/preparation-sorties/logique/parcours/prep";
import { phenomenonText, shortHour } from "@/features/meteo-avalanches/meteo/logique/briefing";
import { formatAmount, formatWhole } from "@/features/meteo-avalanches/meteo/logique/forecast";
import { fr } from "@/shared/i18n/fr";

const t = fr.prepare.weather;
const HOURS: Record<SlotId, [from: number, to: number]> = { nuit: [0, 6], matin: [6, 12], "apres-midi": [12, 18], soir: [18, 24] };

const Missing = () => <span className="wx-nf">{t.notProvided}</span>;

function between(low: number | null, high: number | null, unit: string) {
  if (low === null || high === null) return <Missing />;
  const [a, b] = [formatWhole(low), formatWhole(high)];
  return `${a === b ? a : `${a} à ${b}`} ${unit}`;
}

/** Les quatre créneaux, alignés sur le même axe du temps que le profil. */
export function DaySlotsList({ slots, timezone }: { slots: SlotCopy[]; timezone: string }) {
  return (
    <ol className="prep-slots">
      {slots.map((slot) => {
        const [from, to] = HOURS[slot.id];
        const { value: gust, time } = slot.strongestGust;
        return (
          <li key={slot.id}>
            <div className="prep-slot-head">
              <h3>{t.slots[slot.id]} <span>{t.slot(from, to)}</span></h3>
              <p className="prep-sky">{slot.missing >= to - from ? <Missing /> : slot.phenomena.length ? slot.phenomena.map((p) => phenomenonText(p, timezone)).join(" ; ") : t.noPhenomenon}</p>
            </div>
            <dl>
              <div><dt>{t.temperature}</dt><dd>{between(slot.lowestTemperature, slot.highestTemperature, "°C")}</dd></div>
              <div><dt>{t.gust}</dt><dd>{gust === null || time === null ? <Missing /> : `${formatWhole(gust)}\u00a0km/h ${t.atHour(shortHour(time, timezone))}`}</dd></div>
              <div><dt>{t.precipitation}</dt><dd>{slot.precipitation === null ? <Missing /> : formatAmount(slot.precipitation, "mm")}</dd></div>
              <div><dt>{t.snowfall}</dt><dd>{slot.snowfall === null ? <Missing /> : formatAmount(slot.snowfall, "cm")}</dd></div>
              <div><dt>{t.freezing}</dt><dd>{between(slot.lowestFreezing, slot.highestFreezing, "m")}</dd></div>
            </dl>
            {slot.missing > 0 && <p className="hint">{t.missingHours(slot.missing)}</p>}
          </li>
        );
      })}
    </ol>
  );
}
