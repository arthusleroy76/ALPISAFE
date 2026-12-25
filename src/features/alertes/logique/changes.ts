/**
 * Suivre une sortie sans compte : ce qui a changé depuis la dernière consultation, par comparaison de deux
 * instantanés. Fonctions pures, sans réseau ni stockage : le même calcul servira côté serveur quand les comptes
 * ouvriront (envoi par e-mail). Aucune conclusion sur la sortie, seulement ce que les sources publient.
 */
import { groupByDay, type Forecast } from "@/features/meteo-avalanches/meteo/logique/forecast";

/** Réglages, pas des verdicts : un écart plus petit n'est pas « sans importance », il n'est simplement pas signalé. */
export const ALERT_SETTINGS = {
  /** Écart de l'isotherme 0 °C maximal du jour, en mètres. */
  freezingMeters: 300,
  /** Écart des rafales maximales du jour, en km/h. */
  gustsKmH: 25,
  /** Écart du cumul de précipitations du jour, en mm. */
  precipitationMm: 10,
} as const;

export type ForecastDay = {
  /** Jour de la sortie, à l'heure du point (AAAA-MM-JJ). */
  day: string;
  freezingMax: number | null;
  gustsMax: number | null;
  precipitation: number | null;
  /** Instant où la prévision a été demandée. */
  askedAt: number;
};

/**
 * `bulletins` : date de publication par source. Clé absente : source inconnue (panne, zone non couverte à ce moment) ;
 * `null` : la source a répondu sans date. Rien n'est complété.
 */
export type Observation = {
  bulletins: Record<string, number | null>;
  forecast: ForecastDay | null;
  /** Niveau régional publié pour le jour de la sortie, par source (bulletin français par massif). Absent : source inconnue. */
  levels?: Record<string, DayLevel>;
};
export type DayLevel = { day: string; level: number | null; publishedAt: number | null };

export type Change =
  | { kind: "bulletin"; source: string; publishedAt: number | null }
  | { kind: "level"; source: string; day: string; before: number; after: number; publishedAt: number | null }
  | { kind: "forecast"; metric: "freezing" | "gusts" | "precipitation"; day: string; before: number; after: number; askedAt: number };

export type Alert = { day: string; at: number; changes: Change[] };

export type FollowEntry = {
  title: string;
  /** Massif Météo-France choisi pour suivre son bulletin (la sortie ne garde pas de massif). */
  massif?: number | null;
  followedAt: number;
  checkedAt: number;
  observation: Observation;
  /** Jour de la dernière alerte émise : au plus une par jour. */
  lastAlertDay: string | null;
  /** Alerte pas encore lue. */
  alert: Alert | null;
};

const METRICS = [
  ["freezing", "freezingMax", "freezingMeters"],
  ["gusts", "gustsMax", "gustsKmH"],
  ["precipitation", "precipitation", "precipitationMm"],
] as const;

export function detectChanges(previous: Observation, current: Observation, settings: typeof ALERT_SETTINGS = ALERT_SETTINGS): Change[] {
  const changes: Change[] = [];
  for (const [source, publishedAt] of Object.entries(current.bulletins)) {
    if (publishedAt === null || !(source in previous.bulletins)) continue;
    if (previous.bulletins[source] !== publishedAt) changes.push({ kind: "bulletin", source, publishedAt });
  }
  for (const [source, now] of Object.entries(current.levels ?? {})) {
    const was = previous.levels?.[source];
    if (!was || was.day !== now.day || was.level === null || now.level === null || was.level === now.level) continue;
    changes.push({ kind: "level", source, day: now.day, before: was.level, after: now.level, publishedAt: now.publishedAt });
  }
  const [before, after] = [previous.forecast, current.forecast];
  if (before && after && before.day === after.day) {
    for (const [metric, field, setting] of METRICS) {
      const [was, now] = [before[field], after[field]];
      if (was !== null && now !== null && Math.abs(now - was) >= settings[setting]) {
        changes.push({ kind: "forecast", metric, day: after.day, before: was, after: now, askedAt: after.askedAt });
      }
    }
  }
  return changes;
}

/** Garde l'ancien de ce que la source ne donne pas aujourd'hui. */
const merge = (previous: Observation, current: Observation): Observation => ({
  bulletins: { ...previous.bulletins, ...current.bulletins },
  forecast: current.forecast ?? previous.forecast,
  ...(previous.levels || current.levels ? { levels: { ...previous.levels, ...current.levels } } : {}),
});

/**
 * Compare, décide s'il y a une alerte, et rend l'entrée à garder. Un changement détecté le jour d'une alerte déjà
 * émise attend le lendemain : l'instantané n'avance pas, il sera détecté de nouveau.
 */
export function checkFollow(entry: FollowEntry, current: Observation, { today, now }: { today: string; now: number }): FollowEntry {
  const changes = detectChanges(entry.observation, current);
  if (changes.length === 0) return { ...entry, checkedAt: now, observation: merge(entry.observation, current) };
  if (entry.lastAlertDay === today) return { ...entry, checkedAt: now };
  return { ...entry, checkedAt: now, observation: merge(entry.observation, current), lastAlertDay: today, alert: { day: today, at: now, changes } };
}

const finite = (value: unknown): value is number => typeof value === "number" && Number.isFinite(value);
const orNull = (value: unknown) => (finite(value) ? value : null);

/** Résumé du jour de la sortie dans une prévision, ou `null` si ce jour n'y figure pas. */
export function forecastDayOf(forecast: Forecast, date: string, askedAt: number): ForecastDay | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return null;
  const day = groupByDay(forecast.hours, forecast.timezone).find((d) => d.key === date);
  if (!day) return null;
  const values = (pick: (hour: Forecast["hours"][number]) => number | null) => day.hours.map(pick).filter((v): v is number => v !== null);
  const [freezing, gusts, rain] = [values((h) => h.freezing), values((h) => h.gusts), values((h) => h.precipitation)];
  return {
    day: date,
    freezingMax: freezing.length ? Math.max(...freezing) : null,
    gustsMax: gusts.length ? Math.max(...gusts) : null,
    precipitation: rain.length ? Math.round(rain.reduce((a, b) => a + b, 0) * 10) / 10 : null,
    askedAt,
  };
}

function readForecastDay(value: unknown): ForecastDay | null {
  if (!value || typeof value !== "object") return null;
  const { day, freezingMax, gustsMax, precipitation, askedAt } = value as Record<string, unknown>;
  return typeof day === "string" && finite(askedAt) ? { day, freezingMax: orNull(freezingMax), gustsMax: orNull(gustsMax), precipitation: orNull(precipitation), askedAt } : null;
}

function readChange(value: unknown): Change[] {
  const data = (value && typeof value === "object" ? value : {}) as Record<string, unknown>;
  if (data.kind === "level" && typeof data.source === "string" && typeof data.day === "string" && finite(data.before) && finite(data.after)) {
    return [{ kind: "level", source: data.source, day: data.day, before: data.before, after: data.after, publishedAt: orNull(data.publishedAt) }];
  }
  if (data.kind === "bulletin" && typeof data.source === "string") return [{ kind: "bulletin", source: data.source, publishedAt: orNull(data.publishedAt) }];
  const metric = METRICS.find(([name]) => name === data.metric)?.[0];
  if (data.kind === "forecast" && metric && typeof data.day === "string" && finite(data.before) && finite(data.after) && finite(data.askedAt)) {
    return [{ kind: "forecast", metric, day: data.day, before: data.before, after: data.after, askedAt: data.askedAt }];
  }
  return [];
}

function readEntry(value: unknown): FollowEntry | null {
  if (!value || typeof value !== "object") return null;
  const data = value as Record<string, unknown>;
  const obs = (data.observation && typeof data.observation === "object" ? data.observation : {}) as Record<string, unknown>;
  if (typeof data.title !== "string" || !finite(data.followedAt) || !finite(data.checkedAt)) return null;
  const bulletins: Record<string, number | null> = {};
  for (const [source, at] of Object.entries(obs.bulletins && typeof obs.bulletins === "object" ? obs.bulletins : {})) {
    if (at === null || finite(at)) bulletins[source] = at;
  }
  const levels: Record<string, DayLevel> = {};
  for (const [source, raw] of Object.entries(obs.levels && typeof obs.levels === "object" ? obs.levels : {})) {
    const item = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
    if (typeof item.day === "string") levels[source] = { day: item.day, level: orNull(item.level), publishedAt: orNull(item.publishedAt) };
  }
  const alert = data.alert && typeof data.alert === "object" ? (data.alert as Record<string, unknown>) : null;
  const changes = Array.isArray(alert?.changes) ? alert.changes.flatMap(readChange) : [];
  return {
    title: data.title.slice(0, 120),
    followedAt: data.followedAt,
    checkedAt: data.checkedAt,
    observation: { bulletins, forecast: readForecastDay(obs.forecast), ...(Object.keys(levels).length ? { levels } : {}) },
    ...(Number.isInteger(data.massif) ? { massif: data.massif as number } : {}),
    lastAlertDay: typeof data.lastAlertDay === "string" ? data.lastAlertDay : null,
    alert: alert && typeof alert.day === "string" && finite(alert.at) && changes.length ? { day: alert.day, at: alert.at, changes } : null,
  };
}

/** Relit le stockage : ce qui est abîmé est écarté, un texte illisible rend une liste vide. */
export function readFollows(raw: string | null): Record<string, FollowEntry> {
  try {
    const parsed: unknown = raw ? JSON.parse(raw) : {};
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return {};
    return Object.fromEntries(Object.entries(parsed).flatMap(([id, value]) => { const entry = readEntry(value); return entry ? [[id, entry] as const] : []; }));
  } catch {
    return {};
  }
}
