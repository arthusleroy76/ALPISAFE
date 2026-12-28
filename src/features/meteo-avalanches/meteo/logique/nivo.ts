/**
 * Relevés de postes : réseau nivo-météorologique de Météo-France (fichier CSV public) et sites de mesure à la main du SLF.
 * Le degré de danger estimé par l'observateur (`aval_risque`) n'est pas lu : il se confondrait avec le bulletin officiel.
 * Champs et unités : descriptif de Météo-France du 22/04/2026, voir `docs/superpowers/specs/2026-12-24-mesures-neige-stations-design.md`.
 */
import { dailyDepths, HISTORY_DAYS, type DayDepth } from "./depth-history";
import { number, record, type Point } from "./forecast";
import { distanceKm, KMH_PER_MS, SNOW_FAR_KM, SNOW_MAX_KM } from "./snow";

/** Une avalanche notée par un observateur, en codes du descriptif ; `kind` 0 : rien vu. */
export type ObservedAvalanche = { kind: number; altitude: number | null; aspect: number | null };
export type Post = {
  code: string; label: string; lat: number; lng: number; elevation: number;
  measuredAt: number;
  /** cm. */
  depth: number | null;
  fresh: number | null;
  /** Une hauteur par jour : postes français seulement. */
  history?: DayDepth[];
  /** °C, km/h, degrés : postes français seulement. */
  air?: number | null;
  windKmh?: number | null;
  windFrom?: number | null;
  snowSurface?: number | null;
  /** Code de chasse-neige en altitude, 0 à 9. */
  drift?: number | null;
  avalanche?: ObservedAvalanche | null;
};

/** Le fichier français paraît avec environ un jour de retard. */
export const NIVO_MAX_AGE_SECONDS = 72 * 3600;
export const PLOT_MAX_AGE_SECONDS = 48 * 3600;
export const POSTS_SHOWN = 3;
export const PLOTS_SHOWN = 2;

const KELVIN = 273.15;
const COLUMNS = ["lat", "lon", "geo_id_wmo", "Altitude", "name", "validity_time", "ht_neige", "ssfrai"] as const;

/** Vide, `mq` ou `/` : la valeur n'est pas fournie, jamais zéro. */
const value = (text: string | undefined) => {
  const read = text === undefined || text.trim() === "" ? NaN : Number(text);
  return Number.isFinite(read) ? read : null;
};
const height = (metres: number | null) => (metres === null || metres < 0 ? null : Math.round(metres * 100));
const celsius = (kelvin: number | null) => (kelvin === null ? null : Math.round((kelvin - KELVIN) * 10) / 10);
const code = (read: number | null) => (read === null || !Number.isInteger(read) || read < 0 || read > 9 ? null : read);

/**
 * Le dernier relevé de chaque poste, à partir d'un ou plusieurs fichiers annuels ; `null` quand aucun n'a la forme attendue.
 * L'historique se construit sur les hauteurs de tous les fichiers réunis, des sept jours avant `now`.
 */
export function parseNivo(csv: string | string[], now = Date.now()): Post[] | null {
  const files = [csv].flat().flatMap((file) => {
    const [header, ...lines] = file.split(/\r?\n/);
    const names = header.split(";");
    return COLUMNS.every((column) => names.includes(column)) ? [{ names, lines }] : [];
  });
  if (files.length === 0) return null;
  const latest = new Map<string, Post>();
  const depths = new Map<string, DayDepth[]>();
  const oldest = now / 1000 - HISTORY_DAYS * 86_400;
  const rows = files.flatMap(({ names, lines }) => lines.map((line) => ({ names, line })));
  for (const { names, line } of rows) {
    const cells = line.split(";");
    const cell = (column: string) => cells[names.indexOf(column)];
    const id = cell("geo_id_wmo");
    const stamp = Date.parse(cell("validity_time") ?? "") / 1000;
    const lat = value(cell("lat"));
    const lng = value(cell("lon"));
    const elevation = value(cell("Altitude"));
    if (!id || !Number.isFinite(stamp) || lat === null || lng === null || elevation === null) continue;
    const depth = height(value(cell("ht_neige")));
    if (depth !== null && stamp >= oldest) depths.set(id, [...(depths.get(id) ?? []), { at: stamp, depth }]);
    if (stamp <= (latest.get(id)?.measuredAt ?? -Infinity)) continue;
    const wind = value(cell("ff"));
    const kind = code(value(cell("aval_genre")));
    latest.set(id, {
      code: id, label: cell("name"), lat, lng, elevation, measuredAt: stamp,
      depth,
      fresh: height(value(cell("ssfrai"))),
      air: celsius(value(cell("t"))),
      windKmh: wind === null ? null : Math.round(wind * KMH_PER_MS * 10) / 10,
      // Un vent nul est codé avec la direction 0 : elle ne dit rien.
      windFrom: wind ? value(cell("dd")) : null,
      snowSurface: celsius(value(cell("t_neige"))),
      drift: code(value(cell("chasse_neige"))),
      avalanche: kind === null ? null : { kind, altitude: code(value(cell("aval_depart"))), aspect: code(value(cell("aval_expo"))) },
    });
  }
  return [...latest.values()].map((post) => {
    const days = dailyDepths(depths.get(post.code) ?? [], "Europe/Paris");
    return days.length > 1 ? { ...post, history: days } : post;
  });
}

/** Sites de mesure à la main du SLF : hauteur et neige des 24 h, dernier relevé de chaque site. */
export function parseStudyPlots(stations: unknown, measurements: unknown): Post[] | null {
  if (!Array.isArray(stations) || !Array.isArray(measurements)) return null;
  const latest = new Map<string, { at: number; depth: number | null; fresh: number | null }>();
  for (const entry of measurements) {
    const row = record(entry);
    const at = typeof row?.measure_date === "string" ? Date.parse(row.measure_date) / 1000 : NaN;
    if (!row || typeof row.station_code !== "string" || !Number.isFinite(at)) continue;
    if (at <= (latest.get(row.station_code)?.at ?? -Infinity)) continue;
    const measured = (field: unknown) => {
      const read = number(field);
      return read === null || read < 0 ? null : read;
    };
    latest.set(row.station_code, { at, depth: measured(row.HS), fresh: measured(row.HN_1D) });
  }
  const posts: Post[] = [];
  for (const entry of stations) {
    const row = record(entry);
    const lat = number(row?.lat);
    const lng = number(row?.lon);
    const elevation = number(row?.elevation);
    if (!row || typeof row.code !== "string" || typeof row.label !== "string" || lat === null || lng === null || elevation === null) continue;
    const reading = latest.get(row.code);
    if (reading) posts.push({ code: row.code, label: row.label, lat, lng, elevation, measuredAt: reading.at, depth: reading.depth, fresh: reading.fresh });
  }
  return posts;
}

export type NearPost = { post: Post; km: number; ageSeconds: number; far: boolean };

/** Les plus proches d'abord, dans le rayon de 40 km, parmi les relevés assez récents. */
export function nearestPosts(posts: Post[], point: Point, nowMs: number, maxAgeSeconds: number, limit: number): NearPost[] {
  return posts
    .map((post) => {
      const km = distanceKm(point, { lat: post.lat, lng: post.lng });
      return { post, km, ageSeconds: Math.max(0, Math.round(nowMs / 1000 - post.measuredAt)), far: km > SNOW_FAR_KM };
    })
    .filter((near) => near.km <= SNOW_MAX_KM && near.ageSeconds <= maxAgeSeconds)
    .sort((a, b) => a.km - b.km)
    .slice(0, limit);
}
