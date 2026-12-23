import type { SlotCopy, SlotId } from "@/domain/prepare/prep";
import { phenomenonText, shortHour } from "@/domain/weather/briefing";
import { formatAmount, formatWhole } from "@/domain/weather/forecast";
import { fr } from "@/i18n/fr";

const t = fr.prepare.weather;
const SLOTS: Record<SlotId, { label: string; from: number; to: number }> = {
  nuit: { label: "Nuit", from: 0, to: 6 },
  matin: { label: "Matin", from: 6, to: 12 },
  "apres-midi": { label: "Après-midi", from: 12, to: 18 },
  soir: { label: "Soir", from: 18, to: 24 },
};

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
        const { label, from, to } = SLOTS[slot.id];
        const { value: gust, time } = slot.strongestGust;
        return (
          <li key={slot.id}>
            <h3>{label} <span>{t.slot(from, to)}</span></h3>
            <p className="prep-sky">{slot.missing >= to - from ? <Missing /> : slot.phenomena.length ? slot.phenomena.map((p) => phenomenonText(p, timezone)).join(" ; ") : t.noPhenomenon}</p>
            <dl>
              <div><dt>{t.temperature}</dt><dd>{between(slot.lowestTemperature, slot.highestTemperature, "°C")}</dd></div>
              <div><dt>{t.gust}</dt><dd>{gust === null || time === null ? <Missing /> : `${formatWhole(gust)} km/h à ${shortHour(time, timezone)}`}</dd></div>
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
