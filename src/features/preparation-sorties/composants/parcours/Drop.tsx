"use client";

import { useEffect, useLayoutEffect, useRef } from "react";
import { dropFrames, ease, measure, pointAt, samplePath } from "@/features/preparation-sorties/logique/parcours/trail-curve";
import { TRAIL_PATH, TRAIL_Y, trailPoint } from "./Trail";

const PATH = samplePath(TRAIL_PATH);
/** Les six points du trait, dans le repère du dessin (600 × 40). */
const STATIONS = TRAIL_Y.map((y, i) => [50 + i * 100, y]);
const STATION_AT = STATIONS.map(([x, y]) => PATH.findIndex((point) => point[0] === x && point[1] === y));
const FRAMES = 48;

type Move = { index: number; from: number; to: number; width: number; animation: Animation | null };

/**
 * La goutte posée sur l'étape ouverte. Sa place est celle du point, en CSS : au premier rendu et au redimensionnement
 * elle est juste sans calcul. Seul le trajet est animé, par un décalage qui suit la courbe des pointillés.
 */
export function Drop({ index }: { index: number }) {
  const ref = useRef<HTMLSpanElement>(null);
  const move = useRef<Move>({ index, from: 0, to: 0, width: 0, animation: null });

  useLayoutEffect(() => {
    const drop = ref.current;
    const last = move.current;
    if (!drop || last.index === index) return;
    const width = drop.parentElement!.clientWidth;
    const line = measure(PATH, width / 600, 1);
    const station = (step: number) => line.at[STATION_AT[step]];
    // Interrompue en route, elle repart d'où elle est.
    const running = last.animation?.playState === "running" && last.width === width ? last.animation : null;
    const duration = running ? Number(running.effect!.getTiming().duration) : 0;
    const from = running ? last.from + (last.to - last.from) * ease(Number(running.currentTime ?? 0) / duration) : station(last.index);
    const to = station(index);
    const steps = Math.abs(index - last.index);
    last.animation?.cancel();
    Object.assign(last, { index, from, to, width, animation: null });
    // Sans largeur, la barre est cachée à cette taille d'écran.
    if (!width || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const end = pointAt(line, to);
    last.animation = drop.animate(
      dropFrames(line, from, to, FRAMES).map(({ x, y, angle, sx, sy }) => ({
        transform: `translate(calc(-50% + ${(x - end.x).toFixed(2)}px), calc(-50% + ${(y - end.y).toFixed(2)}px)) rotate(${angle.toFixed(1)}deg) scale(${sx.toFixed(3)}, ${sy.toFixed(3)})`,
      })),
      { duration: Math.min(900, 600 + 75 * (steps - 1)) },
    );
  }, [index]);

  useEffect(() => {
    const settle = () => move.current.animation?.cancel();
    addEventListener("resize", settle);
    return () => removeEventListener("resize", settle);
  }, []);

  return <span ref={ref} className="prep-glide" style={trailPoint(index)} />;
}
