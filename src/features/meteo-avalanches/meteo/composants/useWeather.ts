import { useRef, useState } from "react";
import { samePoint, type PickedDay, type RequestStep } from "@/features/meteo-avalanches/meteo/logique/briefing";
import type { Point } from "@/features/meteo-avalanches/meteo/logique/forecast";
import { fetchForecast, type ForecastAnswer } from "@/features/meteo-avalanches/meteo/donnees/weather";

export { samePoint };
export type ShownForecast = Extract<ForecastAnswer, { status: "ok" }> & { point: Point };
export type WeatherStep = RequestStep;
/** L'heure choisie dans la frise et celle qui l'a précédée, pour écrire l'écart. */
export type PickedHour = { time: number; before: number | null } | null;

/**
 * Rien ne part tant que la prévision n'est pas demandée, et rien n'est gardé après la page.
 * Le jour et l'heure choisis vivent ici : ils survivent à un changement d'onglet et valent pour l'onglet Météo
 * comme pour l'étape Conditions.
 */
export function useWeather() {
  const [point, setPoint] = useState<Point | null>(null);
  const [step, setStep] = useState<WeatherStep>("idle");
  const [shown, setShown] = useState<ShownForecast | null>(null);
  const [dayPick, setDayPick] = useState<PickedDay>(null);
  const [hourPick, setHourPick] = useState<PickedHour>(null);
  /** Seule la dernière demande a le droit de s'afficher. */
  const latest = useRef(0);

  const choose = (next: Point) => {
    latest.current += 1;
    setPoint(next);
    setStep("idle");
  };
  /**
   * `at` : un point choisi dans le même geste (l'état n'est pas encore à jour).
   * Rend la réponse, ou `null` quand une demande plus récente l'a remplacée.
   */
  const ask = async (at: Point | null = point) => {
    if (!at) return null;
    const request = (latest.current += 1);
    setStep("asking");
    const answer = await fetchForecast(at);
    if (request !== latest.current) return null;
    if (answer.status === "ok") {
      setShown({ ...answer, point: at });
      setHourPick(null);
    }
    setStep(answer.status === "ok" ? "idle" : answer.status);
    return answer;
  };
  /** `date` : la date de sortie avec laquelle le jour est choisi, vide sans date. */
  const pickDay = (key: string, date: string) => {
    setDayPick({ key, date });
    setHourPick(null);
  };
  const pickHour = (time: number) => setHourPick((previous) => (previous?.time === time ? previous : { time, before: previous?.time ?? null }));

  return { point, choose, step, shown, ask, dayPick, pickDay, hourPick, pickHour };
}

export type Weather = ReturnType<typeof useWeather>;
