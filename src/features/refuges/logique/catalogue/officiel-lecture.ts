/**
 * Lecture des quatre listes publiques (IGN, Trente, Vénétie, swisstopo). Une réponse ou un fichier inattendu
 * lève une erreur : il ne doit jamais passer pour une source vide.
 */
import { httpsLink } from "@/features/refuges/logique/opening";
import { isDay, number, object, text } from "@/shared/validation/read";
import type { Official } from "./officiel";
import { fromLv95, fromUtm32, type LatLng } from "./projections";

const clean = (value: unknown) => text(value).replace(/\s+/g, " ").trim() || null;
/** 0 est un champ non rempli, pas une altitude de refuge. */
const altitude = (value: unknown) => {
  const metres = typeof value === "string" ? Number(value.trim() || NaN) : number(value);
  return metres !== null && Number.isFinite(metres) && metres > 0 ? Math.round(metres) : null;
};
const day = (value: unknown) => {
  const start = text(value).slice(0, 10).replaceAll("/", "-");
  return isDay(start) ? start : null;
};

function features(json: unknown): Record<string, unknown>[] {
  const list = object(json).features;
  if (!Array.isArray(list)) throw new Error("liste d'objets absente");
  return list.map(object);
}

function positions(coordinates: unknown): [number, number][] {
  if (!Array.isArray(coordinates)) return [];
  return typeof coordinates[0] === "number" ? [coordinates as [number, number]] : coordinates.flatMap(positions);
}

/** Centre de l'emprise d'une géométrie GeoJSON. */
function centre(geometry: unknown): LatLng {
  const all = positions(object(geometry).coordinates);
  if (!all.length) throw new Error("géométrie absente");
  const middle = (axis: 0 | 1) => {
    const values = all.map((position) => position[axis]);
    return (Math.min(...values) + Math.max(...values)) / 2;
  };
  const round = (value: number) => Math.round(value * 1e7) / 1e7;
  return { lat: round(middle(1)), lng: round(middle(0)) };
}

export function readIgn(json: unknown, date: string): Official[] {
  return features(json).flatMap((feature) => {
    const properties = object(feature.properties);
    if (properties.etat_de_l_objet !== "En service") return [];
    return [{
      source: "ign" as const, ref: text(properties.cleabs), name: clean(properties.toponyme),
      nature: clean(properties.nature_detaillee) ?? clean(properties.nature) ?? "", altitude: null, ...centre(feature.geometry),
      confirmedOn: day(properties.date_de_confirmation), date, url: null, unusable: false,
    }];
  });
}

export function readVeneto(json: unknown, date: string): Official[] {
  return features(json).map((feature) => {
    const properties = object(feature.properties);
    return {
      source: "venetie" as const, ref: text(feature.id),
      // La source a des caractères mal encodés (« Ã‚Â ») : ils sont enlevés, rien n'est deviné à leur place.
      name: clean(text(properties.name).replace(/[ÃÂ][^\sA-Za-z]*/g, "")),
      nature: clean(properties.tipo) ?? "", altitude: altitude(properties.quota), ...centre(feature.geometry),
      confirmedOn: null, date, url: null, unusable: text(properties.stato).startsWith("NON AGIBILE"),
    };
  });
}

const view = (bytes: Uint8Array) => new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);

/** Shapefile de multipoints (type 8) : le centre de chaque objet, dans l'ordre du fichier. */
function shapes(shp: Uint8Array): [number, number][] {
  const data = view(shp);
  const list: [number, number][] = [];
  for (let at = 100; at + 8 <= shp.byteLength; at += 8 + data.getInt32(at + 4) * 2) {
    const type = data.getInt32(at + 8, true);
    if (type !== 8) throw new Error(`forme de type ${type}, multipoint attendu`);
    const [minX, minY, maxX, maxY] = [0, 8, 16, 24].map((offset) => data.getFloat64(at + 12 + offset, true));
    list.push([(minX + maxX) / 2, (minY + maxY) / 2]);
  }
  return list;
}

function table(dbf: Uint8Array): Record<string, string>[] {
  const data = view(dbf);
  const [count, header, length] = [data.getUint32(4, true), data.getUint16(8, true), data.getUint16(10, true)];
  const decode = (from: number, to: number) => new TextDecoder().decode(dbf.subarray(from, to)).replace(/\0[\s\S]*$/, "").trim();
  const fields: { name: string; offset: number; width: number }[] = [];
  let offset = 1;
  for (let at = 32; dbf[at] !== 13; at += 32) {
    fields.push({ name: decode(at, at + 11), offset, width: dbf[at + 16] });
    offset += dbf[at + 16];
  }
  return Array.from({ length: count }, (_, row) => {
    const start = header + row * length;
    return Object.fromEntries(fields.map((f) => [f.name, decode(start + f.offset, start + f.offset + f.width)]));
  });
}

export function readTrente(shp: Uint8Array, dbf: Uint8Array): Official[] {
  const [points, rows] = [shapes(shp), table(dbf)];
  if (points.length !== rows.length) throw new Error(`${points.length} formes pour ${rows.length} lignes`);
  return rows.map((row, i) => {
    const date = day(row.dataagg);
    if (!date) throw new Error(`date illisible : ${row.dataagg}`);
    return {
      source: "trente" as const, ref: row.classid, name: clean(row.nome_strut), nature: clean(row.sottotipol) ?? "",
      altitude: altitude(row.quota), ...fromUtm32(...points[i]), confirmedOn: null, date, url: null, unusable: false,
    };
  });
}

/** Point d'un GeoPackage : en-tête « GP », emprise facultative, puis le point en WKB. */
function point(blob: Uint8Array): [number, number] {
  const envelope = [0, 32, 48, 48, 64][(blob[3] >> 1) & 7];
  const at = 8 + envelope;
  const data = view(blob);
  const little = blob[at] === 1;
  return [data.getFloat64(at + 5, little), data.getFloat64(at + 13, little)];
}

export function readSwiss(rows: unknown[], date: string): Official[] {
  return rows.map(object).map((row) => ({
    source: "swisstopo" as const, ref: text(row.accom_uuid), name: clean(row.name), nature: "", altitude: null,
    ...fromLv95(...point(row.geom as Uint8Array)), confirmedOn: null, date, url: httpsLink(row.url_sac_fr), unusable: false,
  }));
}
