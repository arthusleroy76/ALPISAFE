import { describe, expect, it } from "vitest";
import { fromLv95, fromUtm32 } from "@/features/refuges/logique/catalogue/projections";
import { readIgn, readSwiss, readTrente, readVeneto } from "@/features/refuges/logique/catalogue/officiel-lecture";
import { haversineM } from "@/shared/trace/stats";

const metres = (a: { lat: number; lng: number }, lat: number, lng: number) => haversineM({ lat: a.lat, lon: a.lng }, { lat, lon: lng });

describe("conversions en latitude et longitude", () => {
  it("EPSG:25832 (Trentin)", () => {
    // Refuge Antermoia, contrôlé à part.
    expect(metres(fromUtm32(704489, 5150499), 46.4770284719, 11.6639059058)).toBeLessThan(2);
  });

  it("EPSG:2056 (Suisse)", () => {
    expect(metres(fromLv95(2625560, 1151030), 46.510086106, 7.771663271)).toBeLessThan(2);
  });
});

const ign = (properties: Record<string, unknown>) => ({
  type: "Feature",
  geometry: { type: "MultiPolygon", coordinates: [[[[5, 45], [5.002, 45], [5.002, 45.004], [5, 45]]]] },
  properties: { cleabs: "SURF1", toponyme: "Refuge d'essai", nature: "Refuge", nature_detaillee: "Refuge gardé", etat_de_l_objet: "En service", date_de_confirmation: "2026-01-23Z", ...properties },
});

describe("IGN BD TOPO", () => {
  it("prend le centre de l'emprise, la nature détaillée et le jour de confirmation", () => {
    const [record] = readIgn({ features: [ign({})] }, "2026-11-12");
    expect(record).toEqual({
      source: "ign", ref: "SURF1", name: "Refuge d'essai", nature: "Refuge gardé", altitude: null,
      lat: 45.002, lng: 5.001, confirmedOn: "2026-01-23", date: "2026-11-12", url: null, unusable: false,
    });
  });

  it("sans nature détaillée, sans nom, sans confirmation ; hors service écarté", () => {
    const read = readIgn({ features: [
      ign({ nature: "Abri de montagne", nature_detaillee: null, toponyme: null, date_de_confirmation: null }),
      ign({ etat_de_l_objet: "Non exploité" }),
    ] }, "2026-11-12");
    expect(read.map(({ name, nature, confirmedOn }) => [name, nature, confirmedOn])).toEqual([[null, "Abri de montagne", null]]);
  });

  it("une réponse sans liste est une erreur, pas une source vide", () => {
    expect(() => readIgn({}, "2026-11-12")).toThrow();
  });
});

/** Un shapefile de multipoints et son dbf, réduits à ce que la lecture regarde. */
function shapefile(points: [number, number][]) {
  const bytes = new Uint8Array(100 + points.length * 64);
  const view = new DataView(bytes.buffer);
  points.forEach(([x, y], i) => {
    const at = 100 + i * 64;
    view.setInt32(at, i + 1);
    view.setInt32(at + 4, 28);
    view.setInt32(at + 8, 8, true);
    [x, y, x, y].forEach((value, n) => view.setFloat64(at + 12 + n * 8, value, true));
    view.setInt32(at + 44, 1, true);
    view.setFloat64(at + 48, x, true);
    view.setFloat64(at + 56, y, true);
  });
  return bytes;
}

function dbf(fields: string[], rows: string[][]) {
  const WIDTH = 40;
  const header = 32 + fields.length * 32 + 1;
  const length = 1 + fields.length * WIDTH;
  const bytes = new Uint8Array(header + rows.length * length).fill(32);
  bytes.fill(0, 0, header);
  const view = new DataView(bytes.buffer);
  view.setUint32(4, rows.length, true);
  view.setUint16(8, header, true);
  view.setUint16(10, length, true);
  const put = (value: string, at: number) => bytes.set(new TextEncoder().encode(value), at);
  fields.forEach((name, i) => {
    put(name, 32 + i * 32);
    bytes[32 + i * 32 + 16] = WIDTH;
  });
  bytes[header - 1] = 13;
  rows.forEach((row, r) => row.forEach((value, i) => put(value, header + r * length + 1 + i * WIDTH)));
  return bytes;
}

describe("Province de Trente", () => {
  const FIELDS = ["quota", "classid", "dataagg", "nome_strut", "sottotipol"];

  it("lit le point, les champs du dbf et la date des données", () => {
    const [record] = readTrente(shapefile([[704489, 5150499]]), dbf(FIELDS, [["2496", "TUR005_7", "2021/01/01 00:00:00.000", "ANTERMOIA", "RIFUGIO ALPINO"]]));
    expect(record).toMatchObject({ source: "trente", ref: "TUR005_7", name: "ANTERMOIA", nature: "RIFUGIO ALPINO", altitude: 2496, date: "2021-01-01", confirmedOn: null });
    expect(metres(record, 46.4770284719, 11.6639059058)).toBeLessThan(2);
  });

  it("un nombre d'objets différent entre forme et table arrête la lecture", () => {
    expect(() => readTrente(shapefile([]), dbf(FIELDS, [["1", "a", "2021/01/01", "X", "BIVACCO"]]))).toThrow();
  });
});

describe("Regione del Veneto", () => {
  const feature = (properties: Record<string, unknown>) =>
    ({ id: "c.1", geometry: { type: "MultiPoint", coordinates: [[12.3, 46.3]] }, properties: { name: "BARONI Sergio", tipo: "Bivacco", quota: 1732, stato: null, ...properties } });

  it("lit le bivouac, son altitude et la mention « inutilisable »", () => {
    const read = readVeneto({ features: [feature({}), feature({ stato: "NON AGIBILE (al 31.12.2018)", quota: 0 })] }, "2019-01-02");
    expect(read[0]).toMatchObject({ source: "venetie", ref: "c.1", name: "BARONI Sergio", nature: "Bivacco", altitude: 1732, lat: 46.3, lng: 12.3, date: "2019-01-02", unusable: false });
    expect(read[1]).toMatchObject({ altitude: null, unusable: true });
  });

  it("enlève les sauts de ligne et les caractères cassés de la source", () => {
    const [record] = readVeneto({ features: [feature({ name: "CARNIELLI Gianmario -Ã‚Â\u00a0\nDE MARCHI Giuliano\n" })] }, "2019-01-02");
    expect(record.name).toBe("CARNIELLI Gianmario - DE MARCHI Giuliano");
  });
});

describe("swisstopo, hébergements d'hiver", () => {
  const geom = () => {
    const bytes = new Uint8Array(29);
    bytes.set([0x47, 0x50, 0, 1]);
    const view = new DataView(bytes.buffer);
    bytes[8] = 1;
    view.setUint32(9, 1, true);
    view.setFloat64(13, 2625560, true);
    view.setFloat64(21, 1151030, true);
    return bytes;
  };
  const row = (url: string | null) => ({ name: "Blüemlisalphütte SAC", accom_uuid: "{u1}", url_sac_fr: url, geom: geom() });

  it("lit le point et le lien en https seulement", () => {
    const [record, plain, empty] = readSwiss([row("https://www.sac-cas.ch/fr/x"), row("http://www.sac-cas.ch/fr/x"), row(null)], "2026-11-10");
    expect(record).toMatchObject({ source: "swisstopo", ref: "{u1}", name: "Blüemlisalphütte SAC", nature: "", altitude: null, date: "2026-11-10", url: "https://www.sac-cas.ch/fr/x" });
    expect(metres(record, 46.510086106, 7.771663271)).toBeLessThan(2);
    expect([plain.url, empty.url]).toEqual([null, null]);
  });
});
