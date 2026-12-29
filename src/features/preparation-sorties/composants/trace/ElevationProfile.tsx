"use client";

import { useEffect, useMemo, useRef, useState, type KeyboardEvent, type PointerEvent, type ReactNode } from "react";
import { buildChart, buildGradientRuns } from "@/shared/trace/chart";
import { formatDistance, formatElevation, formatGradient } from "@/shared/trace/format";
import { GRADIENT_CLASSES, trackSteepness } from "@/shared/trace/gradient";
import { indexAtDistance, stepIndex, type ProfileSample } from "@/shared/trace/profile";
import { frExplorateur } from "@/shared/i18n/fr-explorateur";

const HEIGHT = 168;
const MARGIN = { left: 46, right: 10, top: 12, bottom: 22 };

export function ElevationProfile({ samples, cursor, onCursor, relief = false, detail }: {
  samples: ProfileSample[];
  /** Les altitudes viennent du modèle de relief : la légende le dit, comme la pastille au-dessus. */
  relief?: boolean;
  cursor: number | null;
  /** Range la légende de raideur et le tableau ailleurs (ligne repliée) ; la note sur la raideur reste sous le profil. */
  detail?: (content: ReactNode) => ReactNode;
  onCursor: (index: number | null) => void;
}) {
  const frame = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(320);
  useEffect(() => {
    const observer = new ResizeObserver(([entry]) => setWidth(Math.max(240, entry.contentRect.width)));
    observer.observe(frame.current!);
    return () => observer.disconnect();
  }, []);

  // Une longue trace ne se redessine pas quand seul le point choisi (ou le reste de la page) change.
  const chart = useMemo(() => buildChart(samples, { width, height: HEIGHT, ...MARGIN }), [samples, width]);
  const steepness = useMemo(() => trackSteepness(samples), [samples]);
  const hasSteepness = steepness.some((point) => point !== null);
  const gradientRuns = useMemo(() => (chart && hasSteepness ? buildGradientRuns(samples, chart, steepness) : null), [samples, chart, steepness, hasSteepness]);
  const total = samples.at(-1)?.d ?? 0;
  const selected = cursor === null ? null : samples[cursor];
  const steepAtCursor = cursor === null ? null : steepness[cursor];

  const moveTo = (distance: number) => onCursor(indexAtDistance(samples, Math.max(0, Math.min(total, distance))));
  const onPointer = (event: PointerEvent<SVGSVGElement>) => {
    const box = event.currentTarget.getBoundingClientRect();
    const ratio = (event.clientX - box.left - MARGIN.left) / (box.width - MARGIN.left - MARGIN.right);
    moveTo(ratio * total);
  };
  const onKey = (event: KeyboardEvent<SVGSVGElement>) => {
    const from = selected?.d ?? 0;
    const steps: Record<string, number> = {
      ArrowRight: total / 100, ArrowUp: total / 100, ArrowLeft: -total / 100, ArrowDown: -total / 100,
      PageUp: total / 10, PageDown: -total / 10,
    };
    if (event.key === "Escape") onCursor(null);
    else if (event.key === "Home" || event.key === "End") {
      event.preventDefault();
      moveTo(event.key === "Home" ? 0 : total);
    } else if (event.key in steps) {
      event.preventDefault();
      const step = steps[event.key];
      onCursor(stepIndex(samples, cursor, from + step, step > 0 ? 1 : -1));
    }
  };
  const readout = selected
    ? `${formatDistance(selected.d)} · ${selected.ele === null ? "altitude absente" : `altitude ${formatElevation(selected.ele)}`}${steepAtCursor ? ` · ${formatGradient(steepAtCursor.percent)}` : ""}`
    : "Choisis un point sur le profil.";
  const rows = Array.from({ length: 13 }, (_, i) => samples[indexAtDistance(samples, (total * i) / 12)]);

  const legendAndTable = (
    <>
      {hasSteepness && (
        <div className="gradient-legend" data-testid="gradient-legend">
          <p className="gradient-legend-title">Raideur du chemin</p>
          <ul>
            {GRADIENT_CLASSES.map((gradientClass) => (
              <li key={gradientClass.key}>
                <span className={`gradient-swatch gradient-${gradientClass.key}`} aria-hidden="true" />
                {gradientClass.label}
              </li>
            ))}
          </ul>
          <p className="hint">C’est la raideur du chemin le long de la trace, pas la pente du terrain autour.</p>
        </div>
      )}
      <details>
        <summary>Voir les altitudes en tableau</summary>
        <table>
          <thead><tr><th scope="col">Distance</th><th scope="col">Altitude</th></tr></thead>
          <tbody>
            {rows.map((row, i) => (
              <tr key={i}><td>{formatDistance(row.d)}</td><td>{formatElevation(row.ele)}</td></tr>
            ))}
          </tbody>
        </table>
      </details>
    </>
  );

  return (
    <figure className="profile">
      <figcaption>Profil altimétrique <span>{relief ? "altitudes du relief" : "altitudes du fichier"}</span></figcaption>
      <div ref={frame}>
        {chart ? (
          <svg
            width={width} height={HEIGHT} viewBox={`0 0 ${width} ${HEIGHT}`} tabIndex={0} role="slider"
            aria-label="Position sur le profil altimétrique" aria-valuemin={0} aria-valuemax={Math.round(total)}
            aria-valuenow={Math.round(selected?.d ?? 0)} aria-valuetext={selected ? readout : "aucun point sélectionné"}
            onPointerMove={onPointer} onPointerDown={onPointer} onKeyDown={onKey}
          >
            {[chart.domain[0], (chart.domain[0] + chart.domain[1]) / 2, chart.domain[1]].map((ele) => (
              <g key={ele}>
                <line className="grid-line" x1={MARGIN.left} x2={width - MARGIN.right} y1={chart.y(ele)} y2={chart.y(ele)} />
                <text className="tick" x={MARGIN.left - 6} y={chart.y(ele) + 4} textAnchor="end">{Math.round(ele)}</text>
              </g>
            ))}
            {[0, 0.5, 1].map((part) => (
              <text key={part} className="tick" x={chart.x(total * part)} y={HEIGHT - 6} textAnchor={part === 0 ? "start" : part === 1 ? "end" : "middle"}>
                {formatDistance(total * part)}
              </text>
            ))}
            {chart.runs.map((run) => (
              <g key={run.line.slice(0, 24)}>
                <path className="area" d={run.area} />
                {!gradientRuns && <path className="line" d={run.line} />}
              </g>
            ))}
            {gradientRuns?.map((run, i) => <path key={i} className={`line gradient-${run.key}`} d={run.d} />)}
            {chart.breaks.map((position) => (
              <line key={position} className="gap-line" x1={position} x2={position} y1={MARGIN.top} y2={HEIGHT - MARGIN.bottom}>
                <title>Coupure dans la trace</title>
              </line>
            ))}
            {selected && (
              <g>
                <line className="cursor-line" x1={chart.x(selected.d)} x2={chart.x(selected.d)} y1={MARGIN.top} y2={HEIGHT - MARGIN.bottom} />
                {selected.ele !== null && <circle className="cursor-dot" cx={chart.x(selected.d)} cy={chart.y(selected.ele)} r={5.5} />}
              </g>
            )}
          </svg>
        ) : null}
      </div>
      <p className="readout" data-testid="profile-readout">{readout}</p>
      {chart && chart.breaks.length > 0 && <p className="hint">Les traits verticaux en tirets marquent une coupure : elle n’est ni dessinée ni comptée.</p>}
      {hasSteepness && detail && <p className="hint">{frExplorateur.traceStart.steepnessNote}</p>}
      {detail ? detail(legendAndTable) : legendAndTable}
    </figure>
  );
}
