"use client";

/** Contenu de la rubrique « Neige » : il relit le bulletin français déjà demandé, sans nouvelle demande. */
import { useEffect, useState } from "react";
import type { FrenchAvalanche } from "@/features/meteo-avalanches/avalanches/composants/useFrenchAvalanche";
import { findMassif } from "@/features/meteo-avalanches/avalanches/donnees/bra-massifs";
import { snowRubric } from "@/features/preparation-sorties/logique/sortie/outing-snow";
import { useNow } from "@/shared/hooks/useNow";
import { outingSnowTexts as t } from "@/shared/i18n/fr-neige-synthese";
import { buildChart } from "@/shared/trace/chart";
import type { ProfileSample } from "@/shared/trace/profile";

const BOX = { width: 320, height: 130, left: 42, right: 8, top: 14, bottom: 8 };

function SnowProfile({ samples, north, south }: { samples: ProfileSample[]; north: number | null; south: number | null }) {
  const limits = [north, south].filter((value): value is number => value !== null);
  const chart = buildChart(samples, { ...BOX, include: limits });
  if (!chart) return null;
  const line = (altitude: number, dashes?: string) => (
    <line x1={BOX.left} x2={BOX.width - BOX.right} y1={chart.y(altitude)} y2={chart.y(altitude)} stroke="currentColor" strokeWidth="1.5" strokeDasharray={dashes} />
  );
  const legend = [north === null ? null : t.legend.north, south === null ? null : t.legend.south].filter(Boolean).join(" ; ");
  return (
    <figure className="profile">
      <svg width="100%" viewBox={`0 0 ${BOX.width} ${BOX.height}`} role="img" aria-label={t.profile(north, south)}>
        {[...new Set([...chart.domain, ...limits])].map((altitude) => (
          <text key={altitude} className="tick" x={BOX.left - 6} y={chart.y(altitude) + 4} textAnchor="end">{Math.round(altitude)}</text>
        ))}
        {chart.runs.map((run) => <path key={run.line.slice(0, 24)} className="line" d={run.line} />)}
        {north !== null && line(north)}
        {south !== null && line(south, "6 4")}
      </svg>
      <p className="hint">{legend}</p>
    </figure>
  );
}

export function OutingSnow({ french, start, startElevation, samples }: {
  french: FrenchAvalanche;
  start: { lat: number; lng: number };
  startElevation: number | null;
  samples: ProfileSample[];
}) {
  const now = useNow();
  const [outside, setOutside] = useState(false);
  useEffect(() => {
    let live = true;
    // `undefined` : contours illisibles, on ne dit alors rien du pays.
    void findMassif({ lat: start.lat, lng: start.lng }).then((massif) => live && setOutside(massif === null));
    return () => {
      live = false;
    };
  }, [start.lat, start.lng]);
  const { facts, lines } = snowRubric({ massif: french.massif, answer: french.answer, outside, startElevation, now });
  return (
    <>
      <ul>{facts.map((fact) => <li key={fact}>{fact}</li>)}</ul>
      {lines && <SnowProfile samples={samples} {...lines} />}
      <p className="hint">{t.source}</p>
    </>
  );
}
