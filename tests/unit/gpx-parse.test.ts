import { describe, expect, it } from "vitest";
import { GpxError, parseGpx } from "@/domain/gpx/parse";

const wrap = (body: string) =>
  `<?xml version="1.0" encoding="UTF-8"?><gpx version="1.1" creator="test" xmlns="http://www.topografix.com/GPX/1/1">${body}</gpx>`;
const pt = (lat: number, lon: number, extra = "") => `<trkpt lat="${lat}" lon="${lon}">${extra}</trkpt>`;

function errorCode(text: string, options?: Parameters<typeof parseGpx>[1]) {
  try {
    parseGpx(text, options);
  } catch (error) {
    return error instanceof GpxError ? error.code : `autre erreur: ${String(error)}`;
  }
  return "aucune erreur";
}

describe("parseGpx", () => {
  it("lit le nom, les points, l'altitude et l'heure d'une trace", () => {
    const gpx = parseGpx(
      wrap(`<metadata><name>Boucle &amp; col</name></metadata><trk><name>Montée</name><trkseg>
        ${pt(45.1, 6.1, "<ele>1500.4</ele><time>2026-03-02T07:30:00Z</time>")}
        ${pt(45.101, 6.101, "<ele>1512</ele>")}
      </trkseg></trk>`),
    );
    expect(gpx.name).toBe("Boucle & col");
    expect(gpx.segments).toHaveLength(1);
    expect(gpx.segments[0].source).toBe("track");
    expect(gpx.segments[0].points).toEqual([
      { lat: 45.1, lon: 6.1, ele: 1500.4, time: "2026-03-02T07:30:00Z" },
      { lat: 45.101, lon: 6.101, ele: 1512, time: null },
    ]);
  });

  it("garde les segments séparés au lieu de les raccorder", () => {
    const gpx = parseGpx(
      wrap(`<trk><trkseg>${pt(45, 6)}${pt(45.001, 6)}</trkseg><trkseg>${pt(45.5, 6.5)}${pt(45.501, 6.5)}</trkseg></trk>`),
    );
    expect(gpx.segments.map((s) => s.points.length)).toEqual([2, 2]);
  });

  it("signale qu'une route GPX relie ses points en ligne droite", () => {
    const gpx = parseGpx(wrap(`<rte><name>Itinéraire</name><rtept lat="45" lon="6"/><rtept lat="45.02" lon="6.02"/></rte>`));
    expect(gpx.segments[0].source).toBe("route");
    expect(gpx.warnings.map((w) => w.code)).toContain("route-straight-lines");
    expect(gpx.name).toBe("Itinéraire");
  });

  it("lit les points de passage", () => {
    const gpx = parseGpx(wrap(`<wpt lat="45.2" lon="6.2"><name>Refuge</name><ele>2200</ele></wpt><trk><trkseg>${pt(45, 6)}${pt(45.001, 6)}</trkseg></trk>`));
    expect(gpx.waypoints).toEqual([{ lat: 45.2, lon: 6.2, ele: 2200, name: "Refuge" }]);
  });

  it("accepte des préfixes d'espace de noms", () => {
    const gpx = parseGpx(`<g:gpx xmlns:g="http://www.topografix.com/GPX/1/1"><g:trk><g:trkseg><g:trkpt lat="45" lon="6"/><g:trkpt lat="45.001" lon="6"/></g:trkseg></g:trk></g:gpx>`);
    expect(gpx.segments[0].points).toHaveLength(2);
  });

  it("écarte les points aux coordonnées invalides et les compte", () => {
    const gpx = parseGpx(wrap(`<trk><trkseg>${pt(45, 6)}<trkpt lat="abc" lon="6"/><trkpt lat="95" lon="6"/><trkpt lon="6"/>${pt(45.001, 6)}</trkseg></trk>`));
    expect(gpx.segments[0].points).toHaveLength(2);
    expect(gpx.warnings).toContainEqual({ code: "invalid-points-skipped", count: 3 });
  });

  it("n'invente pas d'altitude quand elle manque ou n'est pas un nombre", () => {
    const gpx = parseGpx(wrap(`<trk><trkseg>${pt(45, 6)}${pt(45.001, 6, "<ele>haut</ele>")}</trkseg></trk>`));
    expect(gpx.segments[0].points.map((p) => p.ele)).toEqual([null, null]);
    expect(gpx.warnings.map((w) => w.code)).toContain("no-elevation");
  });

  it("signale une altitude partielle", () => {
    const gpx = parseGpx(wrap(`<trk><trkseg>${pt(45, 6, "<ele>10</ele>")}${pt(45.001, 6)}</trkseg></trk>`));
    expect(gpx.warnings.map((w) => w.code)).toContain("partial-elevation");
  });

  it("signale des points très espacés", () => {
    const gpx = parseGpx(wrap(`<trk><trkseg>${pt(45, 6)}${pt(45.05, 6)}${pt(45.1, 6)}</trkseg></trk>`));
    expect(gpx.warnings.map((w) => w.code)).toContain("sparse-points");
  });

  it("donne un nom par défaut et nettoie un nom trop long", () => {
    expect(parseGpx(wrap(`<trk><trkseg>${pt(45, 6)}${pt(45.001, 6)}</trkseg></trk>`)).name).toBe("Trace sans nom");
    const long = parseGpx(wrap(`<trk><name>${"a".repeat(500)}\n\t</name><trkseg>${pt(45, 6)}${pt(45.001, 6)}</trkseg></trk>`));
    expect(long.name).toHaveLength(120);
  });

  it.each([
    ["un fichier qui n'est pas du XML", "pas du xml", "not-xml"],
    ["un XML mal formé", "<gpx><trk></gpx>", "not-xml"],
    ["un XML qui n'est pas un GPX", "<kml></kml>", "not-gpx"],
    ["un GPX sans tracé", wrap(`<wpt lat="45" lon="6"/>`), "no-track"],
    ["un tracé d'un seul point", wrap(`<trk><trkseg>${pt(45, 6)}</trkseg></trk>`), "no-track"],
    ["un DOCTYPE", `<!DOCTYPE gpx [<!ENTITY a "aaaa">]><gpx><trk><trkseg>${pt(45, 6)}${pt(45.001, 6)}</trkseg></trk></gpx>`, "unsafe-xml"],
  ])("refuse %s", (_label, text, code) => {
    expect(errorCode(text)).toBe(code);
  });

  it("refuse un fichier trop volumineux ou avec trop de points", () => {
    const text = wrap(`<trk><trkseg>${pt(45, 6)}${pt(45.001, 6)}${pt(45.002, 6)}</trkseg></trk>`);
    expect(errorCode(text, { maxBytes: 50 })).toBe("too-large");
    expect(errorCode(text, { maxPoints: 2 })).toBe("too-many-points");
  });
});
