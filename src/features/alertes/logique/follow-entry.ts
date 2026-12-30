/**
 * Une sortie suivie telle qu'elle est gardée sur l'appareil : sa forme et sa relecture, rien de la comparaison.
 * Toutes les pages chargent ce fichier (`follow-store`) ; `changes.ts` et `digest.ts` n'arrivent qu'au moment de comparer.
 */
export type Digest = {
  publishedAt: number | null;
  /** `moment|côté de l'altitude|degré|sous-degré`. */
  degrees: string[];
  periods: string[];
  problems: string[];
  /** `problème|moment`. */
  moments: string[];
  /** `problème|orientation`. */
  aspects: string[];
  /** `problème ou degré|altitude`. */
  altitudes: string[];
  amended: boolean;
};
export type Field = "degre" | "sous-degre" | "problemes" | "orientations" | "altitudes" | "evolution" | "amende" | "paru";

export const DIGEST_LISTS = ["degrees", "periods", "problems", "moments", "aspects", "altitudes"] as const;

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
 * `digests` : le contenu comparé, par source ; `null` : la source a répondu sans bulletin pour ce départ.
 * `bulletins` : date de publication par source. Clé absente : source inconnue (panne, zone non couverte à ce moment) ;
 * `null` : la source a répondu sans date. Rien n'est complété.
 */
export type Observation = {
  bulletins: Record<string, number | null>;
  forecast: ForecastDay | null;
  digests?: Record<string, Digest | null>;
  /** Niveau régional publié pour le jour de la sortie, par source (bulletin français par massif). Absent : source inconnue. */
  levels?: Record<string, DayLevel>;
};
export type DayLevel = { day: string; level: number | null; publishedAt: number | null };

export type Change =
  /** `fields` absent : alerte notée quand seule la date de publication était comparée. */
  | { kind: "bulletin"; source: string; publishedAt: number | null; fields?: Field[]; rose?: boolean }
  | { kind: "level"; source: string; day: string; before: number; after: number; publishedAt: number | null }
  | { kind: "forecast"; metric: "freezing" | "gusts" | "precipitation"; day: string; before: number; after: number; askedAt: number };

export type Alert = { day: string; at: number; changes: Change[] };

/** Ce qui a servi à prendre l'instantané : le point (arrondi, vide sans point lisible) et la date de la sortie. */
export type Basis = { point: string; date: string };

export type FollowEntry = {
  title: string;
  /** Massif Météo-France choisi pour suivre son bulletin (la sortie ne garde pas de massif). */
  massif?: number | null;
  followedAt: number;
  checkedAt: number;
  observation: Observation;
  /** Absent des suivis notés avant : reçu à la comparaison suivante. */
  basis?: Basis;
  /** Heure du relevé d'où la comparaison est repartie, après un changement de point ou de date. */
  restartedAt?: number;
  /** Bulletins republiés au même contenu depuis la dernière alerte : dit à l'écran, sans alerte. */
  same?: Array<{ source: string; publishedAt: number | null }>;
  /** Jour de la dernière alerte émise : au plus une par jour, sauf hausse de degré. */
  lastAlertDay: string | null;
  /** Alerte pas encore lue. */
  alert: Alert | null;
};

export const METRICS = [
  ["freezing", "freezingMax", "freezingMeters"],
  ["gusts", "gustsMax", "gustsKmH"],
  ["precipitation", "precipitation", "precipitationMm"],
] as const;

export const finite = (value: unknown): value is number => typeof value === "number" && Number.isFinite(value);
const orNull = (value: unknown) => (finite(value) ? value : null);
const strings = (value: unknown) => (Array.isArray(value) ? value.filter((item): item is string => typeof item === "string") : []);

function readDigest(value: unknown): Digest | null {
  if (!value || typeof value !== "object") return null;
  const data = value as Record<string, unknown>;
  const lists = Object.fromEntries(DIGEST_LISTS.map((name) => [name, strings(data[name])])) as Pick<Digest, (typeof DIGEST_LISTS)[number]>;
  return { publishedAt: orNull(data.publishedAt), ...lists, amended: data.amended === true };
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
  if (data.kind === "bulletin" && typeof data.source === "string") {
    const fields = strings(data.fields) as Field[];
    return [{ kind: "bulletin", source: data.source, publishedAt: orNull(data.publishedAt), ...(fields.length ? { fields, rose: data.rose === true } : {}) }];
  }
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
  const digests = Object.fromEntries(
    Object.entries(obs.digests && typeof obs.digests === "object" ? obs.digests : {}).map(([source, raw]) => [source, readDigest(raw)]),
  );
  const same = (Array.isArray(data.same) ? data.same : []).flatMap((raw) => {
    const item = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
    return typeof item.source === "string" ? [{ source: item.source, publishedAt: orNull(item.publishedAt) }] : [];
  });
  const alert = data.alert && typeof data.alert === "object" ? (data.alert as Record<string, unknown>) : null;
  const changes = Array.isArray(alert?.changes) ? alert.changes.flatMap(readChange) : [];
  const basis = (data.basis && typeof data.basis === "object" ? data.basis : {}) as Record<string, unknown>;
  return {
    title: data.title.slice(0, 120),
    followedAt: data.followedAt,
    checkedAt: data.checkedAt,
    observation: {
      bulletins, forecast: readForecastDay(obs.forecast),
      ...(Object.keys(digests).length ? { digests } : {}), ...(Object.keys(levels).length ? { levels } : {}),
    },
    ...(typeof basis.point === "string" && typeof basis.date === "string" ? { basis: { point: basis.point.slice(0, 40), date: basis.date.slice(0, 10) } } : {}),
    ...(finite(data.restartedAt) ? { restartedAt: data.restartedAt } : {}),
    ...(same.length ? { same } : {}),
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
