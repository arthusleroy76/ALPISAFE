"use client";

import { formatWhole } from "@/features/meteo-avalanches/meteo/logique/forecast";
import { depthRuns, depthScale, type DayDepth } from "@/features/meteo-avalanches/meteo/logique/depth-history";
import { snowTexts } from "@/shared/i18n/fr-neige";

const WIDTH = 220;
const HEIGHT = 44;
const PAD = 4;

const texts = snowTexts.measure.history;
const day = (at: number, timezone: string) => new Intl.DateTimeFormat("fr-FR", { timeZone: timezone, day: "numeric", month: "long" }).format(at * 1000);

/** Les hauteurs écrites, puis leur courbe : un jour sans mesure n'est ni ajouté ni remplacé. */
export function DepthHistory({ station, elevation, days, timezone }: { station: string; elevation: number; days: DayDepth[]; timezone: string }) {
  if (days.length < 2) return null;
  const depths = days.map(({ depth }) => depth);
  const scale = depthScale(depths);
  const [first, last] = [days[0].at, days[days.length - 1].at];
  const x = (at: number) => PAD + ((at - first) / (last - first)) * (WIDTH - 2 * PAD);
  const y = (depth: number) => HEIGHT - PAD - ((depth - scale.low) / (scale.high - scale.low)) * (HEIGHT - 2 * PAD);
  const values = days.map(({ at, depth }) => texts.value(formatWhole(depth), day(at, timezone)));
  return (
    <>
      <span>{texts.sentence(station, formatWhole(elevation), values.join(", "))}</span>
      <svg
        width={WIDTH} height={HEIGHT} viewBox={`0 0 ${WIDTH} ${HEIGHT}`} role="img" tabIndex={0}
        aria-label={texts.curve(station, formatWhole(Math.min(...depths)), formatWhole(Math.max(...depths)), day(first, timezone), day(last, timezone))}
      >
        {depthRuns(days, timezone).map((run) => (
          <polyline key={run[0].at} fill="none" stroke="currentColor" strokeWidth="2" points={run.map(({ at, depth }) => `${x(at).toFixed(1)},${y(depth).toFixed(1)}`).join(" ")} />
        ))}
        {days.map(({ at, depth }) => <circle key={at} cx={x(at)} cy={y(depth)} r="2.5" fill="currentColor" />)}
      </svg>
    </>
  );
}
