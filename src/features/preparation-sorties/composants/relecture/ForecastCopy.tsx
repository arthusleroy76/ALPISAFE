import type { SlotCopy, WeatherCopy } from "@/features/preparation-sorties/logique/parcours/prep";
import type { Review } from "@/features/preparation-sorties/logique/parcours/review";
import { longDate, phenomenonText, shortHour } from "@/features/meteo-avalanches/meteo/logique/briefing";
import { formatAmount, formatMoment, formatWhole } from "@/features/meteo-avalanches/meteo/logique/forecast";
import { fr } from "@/shared/i18n/fr";

const t = fr.prepare.weather;

const range = (low: number | null, high: number | null, unit: string) =>
  low === null || high === null ? t.notProvided : `${low === high ? formatWhole(low) : `${formatWhole(low)} à ${formatWhole(high)}`} ${unit}`;

const amount = (value: number | null, unit: "mm" | "cm") => (value === null ? t.notProvided : formatAmount(value, unit));

/** Sur téléphone, les colonnes sont étroites : « 5 h » ne se coupe pas. */
const solid = (text: string) => text.replace(/(\d) h/g, "$1\u00a0h");

/**
 * La copie gardée, en tableau, avec l'altitude, l'heure du calcul et la source. Sur téléphone, les lignes passent
 * en grille : les rôles écrits gardent le tableau aux lecteurs d'écran.
 */
export function ForecastTable({ copy, day }: { copy: WeatherCopy; day: string }) {
  const rows: [string, (slot: SlotCopy) => string][] = [
    // Un créneau dure 6 h : sans aucune d'elles, l'absence de phénomène ne veut rien dire.
    [t.phenomenon, (slot) => (slot.missing >= 6 ? t.notProvided : slot.phenomena.length ? slot.phenomena.map((p) => phenomenonText(p, copy.timezone)).join(" ; ") : t.noPhenomenon)],
    [t.temperature, (slot) => range(slot.lowestTemperature, slot.highestTemperature, "°C")],
    [t.gust, ({ strongestGust: { value, time } }) => (value === null || time === null ? t.notProvided : `${formatWhole(value)}\u00a0km/h ${t.atHour(shortHour(time, copy.timezone))}`)],
    [t.precipitation, (slot) => amount(slot.precipitation, "mm")],
    [t.snowfall, (slot) => amount(slot.snowfall, "cm")],
    [t.freezing, (slot) => range(slot.lowestFreezing, slot.highestFreezing, "m")],
  ];
  return (
    <>
      <table role="table">
        <caption>{t.dayTitle(longDate(day))}</caption>
        <thead>
          <tr role="row">
            <td />
            {copy.slots.map((slot) => <th key={slot.id} role="columnheader" scope="col">{t.slots[slot.id]}{slot.missing > 0 && <small>{t.missingHours(slot.missing)}</small>}</th>)}
          </tr>
        </thead>
        <tbody>
          {rows.map(([name, value]) => (
            <tr key={name} role="row">
              <th role="rowheader" scope="row">{name}</th>
              {copy.slots.map((slot) => <td key={slot.id} role="cell">{solid(value(slot))}</td>)}
            </tr>
          ))}
        </tbody>
      </table>
      <p className="hint">
        {t.facts.elevation} : {copy.elevation === null ? t.unknownElevation : t.metres(formatWhole(copy.elevation))}. {t.facts.run} : {copy.runAt ? formatMoment(copy.runAt, copy.timezone) : t.unknownRun}. {t.facts.source} : {t.sourceName}, CC BY 4.0.
      </p>
    </>
  );
}

/** Ce qui se relira sans réseau, toujours avec sa date. */
export function ForecastCopy({ forecast }: { forecast: NonNullable<Review["forecast"]> }) {
  const { copy, day, text } = forecast;
  return (
    <section className="prep-part" aria-labelledby="prep-copy">
      <h2 id="prep-copy">{t.copyTitle}</h2>
      <div className="prep-copy">
        <p>{text}</p>
        <ForecastTable copy={copy} day={day} />
        <p className="hint">{fr.weather.limits}</p>
      </div>
    </section>
  );
}
