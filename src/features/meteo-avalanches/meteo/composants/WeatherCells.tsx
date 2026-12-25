import { compass, formatAmount, formatHour, formatWhole, weatherLabel, type Hour } from "@/features/meteo-avalanches/meteo/logique/forecast";

/** Les cases d'une heure du tableau : temps, air, vent, précipitations. « n. f. » : non fourni, jamais un zéro. */
export function Cells({ hour }: { hour: Hour }) {
  const direction = compass(hour.direction);
  return (
    <>
      <td>
        {weatherLabel(hour.code) ?? "n. f."}
        <small>nuages {hour.cloud === null ? "n. f." : `${formatWhole(hour.cloud)} %`}</small>
      </td>
      <td>
        {hour.temperature === null ? "n. f." : `${formatWhole(hour.temperature)} °C`}
        <small>{hour.freezing === null ? "0 °C : n. f." : <>0 °C à <span>{formatWhole(hour.freezing)} m</span></>}</small>
      </td>
      <td>
        {direction ? `${direction} ` : ""}{formatWhole(hour.wind)}
        <small>raf. {formatWhole(hour.gusts)}</small>
      </td>
      <td>
        {formatAmount(hour.precipitation, "mm")}
        <small>neige <span>{formatAmount(hour.snowfall, "cm")}</span></small>
      </td>
    </>
  );
}

export function Row({ hour, timezone }: { hour: Hour; timezone: string }) {
  return (
    <tr>
      <th scope="row">{formatHour(hour.time, timezone)}</th>
      <Cells hour={hour} />
    </tr>
  );
}
