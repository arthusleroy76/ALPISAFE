"use client";

import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from "react";
import { buildChart } from "@/domain/track/chart";
import { formatDistance, formatElevation } from "@/domain/track/format";
import { indexAtDistance, type ProfileSample } from "@/domain/track/profile";

const HEIGHT = 168;
const MARGIN = { left: 46, right: 10, top: 12, bottom: 22 };

export function ElevationProfile({ samples, cursor, onCursor, relief = false }: {
  samples: ProfileSample[];
  /** Les altitudes viennent du modèle de relief : la légende le dit, comme la pastille au-dessus. */
  relief?: boolean;
  cursor: number | null;
  onCursor: (index: number | null) => void;
}) {
  const frame = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(320);
  useEffect(() => {
    const observer = new ResizeObserver(([entry]) => setWidth(Math.max(240, entry.contentRect.width)));
    observer.observe(frame.current!);
    return () => observer.disconnect();
  }, []);

  const chart = buildChart(samples, { width, height: HEIGHT, ...MARGIN });
  const total = samples.at(-1)?.d ?? 0;
  const selected = cursor === null ? null : samples[cursor];

  const moveTo = (distance: number) => onCursor(indexAtDistance(samples, Math.max(0, Math.min(total, distance))));
  const onPointer = (event: PointerEvent<SVGSVGElement>) => {
    const box = event.currentTarget.getBoundingClientRect();
    const ratio = (event.clientX - box.left - MARGIN.left) / (box.width - MARGIN.left - MARGIN.right);
    moveTo(ratio * total);
  };
  const onKey = (event: KeyboardEvent<SVGSVGElement>) => {
    const from = selected?.d ?? 0;
    const steps: Record<string, number> = {
      ArrowRight: from + total / 100, ArrowUp: from + total / 100, ArrowLeft: from - total / 100, ArrowDown: from - total / 100,
      PageUp: from + total / 10, PageDown: from - total / 10, Home: 0, End: total,
    };
    if (event.key === "Escape") onCursor(null);
    else if (event.key in steps) {
      event.preventDefault();
      moveTo(steps[event.key]);
    }
  };
  const readout = selected
    ? `${formatDistance(selected.d)} · ${selected.ele === null ? "altitude absente" : `altitude ${formatElevation(selected.ele)}`}`
    : "Survole, touche ou utilise les flèches pour situer un point sur la carte.";
  const rows = Array.from({ length: 13 }, (_, i) => samples[indexAtDistance(samples, (total * i) / 12)]);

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
                <path className="line" d={run.line} />
              </g>
            ))}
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
    </figure>
  );
}
