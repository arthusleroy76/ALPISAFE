/**
 * Incidents routiers du jour publiés par le Gobierno de Navarra (CSV, CC BY 4.0). Les textes restent en espagnol.
 * Le fichier écrit ses heures sans fuseau : elles sont reprises telles quelles, sans calcul d'âge.
 * Une route absente du fichier n'est pas dite ouverte.
 */
import { clip, type NatureKey, type RoadEvent } from "@/features/routes-et-cols/logique/events";

/** `unlocated` : annonces sans position lisible, qu'on ne peut pas placer par rapport au départ. */
export type NavarreFile = { updated: string | null; unlocated: number; events: RoadEvent[] };

/** Au-delà, ce n'est plus le fichier attendu (10 Ko le 28/12/2026). */
const MAX_CHARS = 2_000_000;
const COLUMNS = ["Ultima_actualizacion", "Ubicacion", "Fecha_incidencia", "Afeccion", "Categoria", "Tipo", "Otros_datos", "Coord_X_en_EPSG_25830", "Coord_Y_en_EPSG_25830", "Carretera"] as const;
const MONTHS = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];

/** RFC 4180 : guillemets doublés, virgules et retours à la ligne dans un champ. */
function rows(csv: string) {
  const all: string[][] = [];
  let row: string[] = [];
  let field = "";
  let quoted = false;
  for (let i = 0; i < csv.length; i++) {
    const char = csv[i];
    if (quoted) {
      if (char !== '"') field += char;
      else if (csv[i + 1] === '"') field += csv[++i];
      else quoted = false;
    } else if (char === '"') quoted = true;
    else if (char === ",") { row.push(field); field = ""; }
    else if (char === "\n") { row.push(field); all.push(row); row = []; field = ""; }
    else if (char !== "\r") field += char;
  }
  if (field || row.length) all.push([...row, field]);
  return all.filter((one) => one.some(Boolean));
}

/** « 18 Dec 2026 » à midi UTC, pour que le jour affiché reste le bon ; `null` si la forme change. */
function day(value: string) {
  const [, date, month, year] = /^(\d{1,2}) ([A-Za-z]{3}) (\d{4})$/.exec(value.trim()) ?? [];
  const index = MONTHS.indexOf(month?.toLowerCase());
  return index < 0 ? null : Date.UTC(Number(year), index, Number(date), 12);
}

/** UTM fuseau 30 nord, ellipsoïde GRS80 (EPSG:25830) vers latitude et longitude. */
function fromUtm30(x: number, y: number) {
  const a = 6_378_137;
  const e2 = 0.00669438002290;
  const e1 = (1 - Math.sqrt(1 - e2)) / (1 + Math.sqrt(1 - e2));
  const mu = y / 0.9996 / (a * (1 - e2 / 4 - (3 * e2 ** 2) / 64 - (5 * e2 ** 3) / 256));
  const phi = mu + ((3 * e1) / 2 - (27 * e1 ** 3) / 32) * Math.sin(2 * mu) + ((21 * e1 ** 2) / 16 - (55 * e1 ** 4) / 32) * Math.sin(4 * mu) + ((151 * e1 ** 3) / 96) * Math.sin(6 * mu);
  const ep2 = e2 / (1 - e2);
  const c = ep2 * Math.cos(phi) ** 2;
  const t = Math.tan(phi) ** 2;
  const w = 1 - e2 * Math.sin(phi) ** 2;
  const n = a / Math.sqrt(w);
  const r = (a * (1 - e2)) / w ** 1.5;
  const d = (x - 500_000) / (n * 0.9996);
  const lat = phi - ((n * Math.tan(phi)) / r) * (d ** 2 / 2 - ((5 + 3 * t + 10 * c - 4 * c ** 2 - 9 * ep2) * d ** 4) / 24 + ((61 + 90 * t + 298 * c + 45 * t ** 2 - 252 * ep2 - 3 * c ** 2) * d ** 6) / 720);
  const lng = (d - ((1 + 2 * t + c) * d ** 3) / 6 + ((5 - 2 * c + 28 * t - 3 * c ** 2 + 8 * ep2 + 24 * t ** 2) * d ** 5) / 120) / Math.cos(phi);
  return { lat: (lat * 180) / Math.PI, lng: -3 + (lng * 180) / Math.PI };
}

function natures(effect: string, category: string): NatureKey[] {
  if (/^carretera cortada/i.test(effect)) return ["closed"];
  if (/^carril.*(cerrado|cortado)/i.test(effect)) return ["laneClosed"];
  return [category === "Obras" ? "works" : "other"];
}

/** `null` : fichier vide, colonne attendue absente ou aucune ligne située. */
export function parseNavarre(csv: string): NavarreFile | null {
  if (csv.length > MAX_CHARS) return null;
  const [header, ...lines] = rows(csv.replace(/^\uFEFF/, ""));
  if (!header || !COLUMNS.every((name) => header.includes(name))) return null;
  const records = lines.map((line) => Object.fromEntries(COLUMNS.map((name) => [name, (line[header.indexOf(name)] ?? "").trim()])) as Record<(typeof COLUMNS)[number], string>);
  const events = records.flatMap((record, index): RoadEvent[] => {
    const x = Number(record.Coord_X_en_EPSG_25830 || Number.NaN);
    const y = Number(record.Coord_Y_en_EPSG_25830 || Number.NaN);
    if (!Number.isFinite(x) || !Number.isFinite(y)) return [];
    return [{
      id: `navarre-${index}`,
      source: "navarre",
      natures: natures(record.Afeccion, record.Categoria),
      road: record.Carretera || null,
      place: record.Ubicacion || null,
      text: record.Otros_datos ? [clip(record.Otros_datos.replace(/\s+/g, " "))] : [],
      lang: "es",
      terms: [...new Set([record.Afeccion, record.Categoria, record.Tipo].filter(Boolean))],
      start: day(record.Fecha_incidencia),
      end: null,
      endAt: null,
      periods: null,
      published: null,
      emitter: null,
      points: [fromUtm30(x, y)],
    }];
  });
  if (records.length && !events.length) return null;
  const updated = records[0]?.Ultima_actualizacion ?? "";
  return { updated: /^\d{2} [A-Za-z]{3} \d{4} \d{2}:\d{2}$/.test(updated) ? updated : null, unlocated: records.length - events.length, events };
}
