import { useRef, useState } from "react";
import { roundPoint, type Point } from "@/domain/weather/forecast";
import { fetchForecast, type ForecastAnswer } from "@/lib/weather";

export type ShownForecast = Extract<ForecastAnswer, { status: "ok" }> & { point: Point };
export type WeatherStep = "idle" | "asking" | "busy" | "failed";

/** Le même point au sens de la demande envoyée : mêmes coordonnées arrondies. */
export const samePoint = (a: Point, b: Point) => {
  const [x, y] = [roundPoint(a), roundPoint(b)];
  return x.lat === y.lat && x.lng === y.lng;
};

/** Rien ne part tant que la prévision n'est pas demandée, et rien n'est gardé après la page. */
export function useWeather() {
  const [point, setPoint] = useState<Point | null>(null);
  const [step, setStep] = useState<WeatherStep>("idle");
  const [shown, setShown] = useState<ShownForecast | null>(null);
  /** Seule la dernière demande a le droit de s'afficher. */
  const latest = useRef(0);

  const choose = (next: Point) => {
    latest.current += 1;
    setPoint(next);
    setStep("idle");
  };
  const ask = async () => {
    if (!point) return;
    const request = (latest.current += 1);
    setStep("asking");
    const answer = await fetchForecast(point);
    if (request !== latest.current) return;
    if (answer.status === "ok") setShown({ ...answer, point });
    setStep(answer.status === "ok" ? "idle" : answer.status);
  };

  return { point, choose, step, shown, ask };
}

export type Weather = ReturnType<typeof useWeather>;
