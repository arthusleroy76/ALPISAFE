/**
 * Les phrases sur l'écart entre modèles, pour les heures affichées d'un jour. Elles ne disent que ce qui est comparé :
 * jamais « du jour » sur une journée coupée, jamais « écart faible » sur une journée couverte en partie.
 */
import { ensembleTexts as texts } from "@/shared/i18n/fr-ensemble";
import type { CompareValueId, Comparison, ModelKey } from "./compare";
import { formatAmount, formatHour, formatWhole } from "./forecast";
import { cumulSpread, hourlySpread } from "./levels";

export function formatValue(valueId: CompareValueId, raw: number | null): string {
  if (valueId === "precipitation") return formatAmount(raw, "mm");
  if (valueId === "snowfall") return formatAmount(raw, "cm");
  if (raw === null) return formatWhole(raw);
  return `${formatWhole(raw)} ${valueId === "temperature_2m" ? "°C" : "km/h"}`;
}

/** `left` : le jour en cours, dont les heures passées ne sont plus là ; `shown` : la prévision s'arrête avant 23 h. */
type Cut = "left" | "shown" | null;
const cutOf = (times: number[], timezone: string): Cut =>
  formatHour(times[0], timezone) !== "00 h" ? "left" : formatHour(times[times.length - 1], timezone) !== "23 h" ? "shown" : null;

/** Les heures comparées, quand tous les modèles y donnent la même chose : la plus petite et la plus grande. */
function sharedRange<Id extends ModelKey>(comparison: Comparison<Id>, ids: readonly Id[], valueId: CompareValueId, times: number[]) {
  const shared = times.flatMap((time) => {
    const index = comparison.times.indexOf(time);
    const values = ids.map((id) => comparison.series[id][valueId]?.[index]).filter((v): v is number => typeof v === "number");
    return values.length < 2 ? [] : [values[0]];
  });
  return { low: Math.min(...shared), high: Math.max(...shared) };
}

export function spreadNotes<Id extends ModelKey>(
  comparison: Comparison<Id>, ids: readonly Id[], valueId: CompareValueId, label: string, times: number[], timezone: string,
): string[] {
  const hours = times.length;
  if (!hours) return [];
  const cut = cutOf(times, timezone);
  const span = (low: number, high: number) => `de ${formatValue(valueId, low)} à ${formatValue(valueId, high)}`;

  if (valueId === "precipitation" || valueId === "snowfall") {
    const total = cumulSpread(comparison, ids, valueId, times);
    if (!total) return [texts.partial(0, hours)];
    const name = texts.totalLabel[valueId];
    const range = span(total.low, total.high);
    if (total.hours !== hours) return [texts.commonTotal(name, total.hours, cut ? texts.outOf[cut](hours) : `${hours}`, total.models, range)];
    return [cut ? texts.cutTotal(name, texts.cut[cut](hours), range, total.models) : texts.total(name, range, total.models, hours)];
  }

  const { compared, fewest, most, widest } = hourlySpread(comparison, ids, valueId, times);
  const complete = compared === hours;
  const notes = complete ? [] : [texts.partial(compared, hours)];
  // Sur une journée couverte en partie, rien ne permet de dire que l'écart est faible, ni qu'il n'y en a pas.
  if (widest && (complete || widest.diverge)) {
    if (widest.high === widest.low) {
      const { low, high } = sharedRange(comparison, ids, valueId, times);
      const value = low === high ? formatValue(valueId, low) : texts.varyingValue(span(low, high));
      notes.push(`${label} : ${texts.same(fewest === most ? fewest : null, ids.length, value)}.`);
    } else {
      const hour = formatHour(widest.time, timezone);
      const at = !complete ? texts.at(label, hour) : cut ? texts.atWidestCut(label, hour, texts.cut[cut](hours)) : texts.atWidest(label, hour);
      const sentence = (widest.diverge ? texts.diverge : texts.close)(span(widest.low, widest.high), widest.count, ids.length);
      notes.push(`${at} : ${sentence}.`);
    }
  }
  if (complete && fewest !== most) notes.push(texts.varying(fewest, most));
  return notes;
}
