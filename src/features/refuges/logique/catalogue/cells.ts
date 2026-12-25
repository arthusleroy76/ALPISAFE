/** Découpage du catalogue en cases d'un degré, nommées par leur coin sud-ouest (« N45E006 »). */
import type { Bbox } from "@/shared/geo/geo";

const pad = (value: number, length: number) => String(Math.abs(value)).padStart(length, "0");

export const cellOf = (lat: number, lng: number) => {
  const [south, west] = [Math.floor(lat), Math.floor(lng)];
  return `${south < 0 ? "S" : "N"}${pad(south, 2)}${west < 0 ? "W" : "E"}${pad(west, 3)}`;
};

export function cellBbox(cell: string): Bbox {
  const [, ns, lat, ew, lng] = /^([NS])(\d{2})([EW])(\d{3})$/.exec(cell)!;
  const [south, west] = [(ns === "S" ? -1 : 1) * Number(lat), (ew === "W" ? -1 : 1) * Number(lng)];
  return [west, south, west + 1, south + 1];
}

export function cellsFor([west, south, east, north]: Bbox): string[] {
  const cells: string[] = [];
  for (let lat = Math.floor(south); lat <= Math.floor(north); lat++) {
    for (let lng = Math.floor(west); lng <= Math.floor(east); lng++) cells.push(cellOf(lat, lng));
  }
  return cells;
}

/** Une rangée de cases : latitude, puis longitudes de la première à la dernière incluse. */
const rows = (...list: [number, number, number][]) => list.flatMap(([lat, from, to]) => cellsFor([from, lat, to, lat]));

/**
 * Les cases sont des rectangles : elles débordent sur le Jura, la Forêt-Noire ou la plaine. Rien n'est écarté
 * pour cela, le catalogue ne sait pas encore où finit un massif.
 */
export const ZONES = [
  { name: "Alpes", countries: ["FR", "MC", "CH", "LI", "IT", "DE", "AT", "SI"], cells: rows([43, 5, 7], [44, 5, 7], [45, 5, 15], [46, 5, 16], [47, 7, 16]) },
  { name: "Pyrénées", countries: ["FR", "ES", "AD"], cells: rows([42, -2, 3], [43, -2, 1]) },
];
