/**
 * Suivre une sortie sans compte : ce qui a changé depuis la dernière consultation, par comparaison de deux
 * instantanés. Fonctions pures, sans réseau ni stockage : le même calcul servira côté serveur quand les comptes
 * ouvriront (envoi par e-mail). Aucune conclusion sur la sortie, seulement ce que les sources publient.
 */
import { compareDigests, hasDegree } from "@/features/alertes/logique/digest";
import { finite, METRICS, type Change, type FollowEntry, type ForecastDay, type Observation } from "@/features/alertes/logique/follow-entry";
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

export function detectChanges(previous: Observation, current: Observation, settings: typeof ALERT_SETTINGS = ALERT_SETTINGS): Change[] {
  const changes: Change[] = [];
  for (const [source, now] of Object.entries(current.levels ?? {})) {
    const was = previous.levels?.[source];
    if (!was || was.day !== now.day || was.level === null || now.level === null || was.level === now.level) continue;
    changes.push({ kind: "level", source, day: now.day, before: was.level, after: now.level, publishedAt: now.publishedAt });
  }
  for (const [source, now] of Object.entries(current.digests ?? {})) {
    const was = previous.digests?.[source];
    if (!now) continue;
    if (was === undefined) {
      // Suivi noté quand seule la date était comparée : une dernière fois « nouvelle publication ».
      const date = previous.bulletins[source];
      if (finite(date) && now.publishedAt !== null && date !== now.publishedAt) changes.push({ kind: "bulletin", source, publishedAt: now.publishedAt });
      continue;
    }
    const { fields, rose } = was ? compareDigests(was, now) : { fields: ["paru" as const], rose: hasDegree(now) };
    // Le degré du jour de la sortie a déjà sa ligne, sauf si elle dit une baisse quand le bulletin monte.
    const said = changes.some((change) => change.kind === "level" && change.source === source && (change.after > change.before || !rose));
    const rest = said ? fields.filter((field) => field !== "degre" && field !== "sous-degre") : fields;
    if (rest.length) changes.push({ kind: "bulletin", source, publishedAt: now.publishedAt, fields: rest, rose });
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
function merge(previous: Observation, current: Observation): Observation {
  const digests = { ...previous.digests };
  for (const [source, digest] of Object.entries(current.digests ?? {})) digests[source] = digest ?? digests[source] ?? null;
  return {
    bulletins: { ...previous.bulletins, ...current.bulletins },
    forecast: current.forecast ?? previous.forecast,
    ...(previous.digests || current.digests ? { digests } : {}),
    ...(previous.levels || current.levels ? { levels: { ...previous.levels, ...current.levels } } : {}),
  };
}

const rises = (change: Change) => (change.kind === "level" ? change.after > change.before : change.kind === "bulletin" && !!change.rose);

/** Les sources dont la date de publication a changé sans changer ce qui est comparé. */
function republished(entry: FollowEntry, current: Observation) {
  const found = new Map((entry.same ?? []).map((item) => [item.source, item.publishedAt]));
  for (const [source, digest] of Object.entries(current.digests ?? {})) {
    const was = entry.observation.digests?.[source];
    if (was && digest && was.publishedAt !== digest.publishedAt) found.set(source, digest.publishedAt);
  }
  return [...found].map(([source, publishedAt]) => ({ source, publishedAt }));
}

/**
 * Compare, décide s'il y a une alerte, et rend l'entrée à garder. Un changement détecté le jour d'une alerte déjà
 * émise attend le lendemain, sauf hausse de degré : l'instantané n'avance pas, il sera détecté de nouveau.
 */
export function checkFollow(entry: FollowEntry, current: Observation, { today, now }: { today: string; now: number }): FollowEntry {
  const changes = detectChanges(entry.observation, current);
  if (changes.length === 0) {
    const same = republished(entry, current);
    return { ...entry, checkedAt: now, observation: merge(entry.observation, current), ...(same.length ? { same } : {}) };
  }
  // Un changement qui attend rend fausse la mention « republié, mêmes champs ».
  if (entry.lastAlertDay === today && !changes.some(rises)) return { ...entry, checkedAt: now, same: [] };
  // Une alerte prend le relais de l'avis « la comparaison repart ».
  const kept = { ...entry };
  delete kept.restartedAt;
  return { ...kept, checkedAt: now, observation: merge(entry.observation, current), same: [], lastAlertDay: today, alert: { day: today, at: now, changes } };
}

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
