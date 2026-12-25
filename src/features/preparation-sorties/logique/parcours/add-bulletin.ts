/** Ajouter un bulletin plus récent à une sortie enregistrée. Conception : 2026-12-23-page-meteo-directe-design.md. */
import type { SavedOuting } from "@/features/preparation-sorties/logique/sortie/saved";
import type { Point } from "@/features/meteo-avalanches/meteo/logique/forecast";
import { withForecastRead } from "./draft";
import { basisOf, type WeatherCopy } from "./prep";
import { localDay, reach } from "./weather-slots";

export type BulletinPlan =
  /** `place` et `when` : ceux de la sortie au moment de la demande, comparés avant d'écrire. */
  | { status: "ask"; day: string; point: Point; place: string; when: string }
  | { status: "no-place" }
  | { status: "past" }
  | { status: "beyond"; readableFrom: string };

/** Quel jour demander, au lieu de la sortie, ou pourquoi ne rien demander. */
export function bulletinPlan(outing: SavedOuting, now: Date): BulletinPlan {
  const place = outing.prep?.place;
  if (!place) return { status: "no-place" };
  const { date } = outing.details;
  const period = outing.prep?.period ?? null;
  const range = reach(date || period || "", now);
  if (range.status === "past") return { status: "past" };
  if (range.status === "beyond") return { status: "beyond", readableFrom: range.readableFrom! };
  const today = localDay(now);
  const start = date || period?.from || today;
  const basis = basisOf(outing);
  return { status: "ask", day: start < today ? today : start, point: { lat: place.lat, lng: place.lng }, place: basis.place, when: basis.when };
}

/** `null` : le lieu ou la date de la sortie a changé depuis la demande, ce bulletin n'est plus le sien. */
export function replaceBulletin(current: SavedOuting, plan: Extract<BulletinPlan, { status: "ask" }>, askedAt: number, copy: WeatherCopy): SavedOuting | null {
  const basis = basisOf(current);
  if (basis.place !== plan.place || basis.when !== plan.when) return null;
  return withForecastRead(current, askedAt, plan.day, copy);
}
