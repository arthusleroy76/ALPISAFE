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

describe("provenance d'un itinéraire en ligne", () => {
  const ORIGIN = (extra = "") =>
    `<alpisafe:origin source="c2c" id="1" name="Col fictif" pageUrl="https://www.camptocamp.org/routes/1" licenceName="CC-BY-SA-3.0" licenceUrl="https://creativecommons.org/licenses/by-sa/3.0/" attributionUrl="https://www.camptocamp.org/routes/history/1/fr" modified="2024-05-01" copied="2026-12-08" cut="false" gaps="true">${extra}<alpisafe:grade scale="T (CAS)" value="T2"/></alpisafe:origin>`;
  const file = (creator: string, href: string, origin = ORIGIN()) =>
    `<?xml version="1.0"?><gpx version="1.1" creator="${creator}" xmlns="http://www.topografix.com/GPX/1/1" xmlns:alpisafe="https://alpisafe.fr/gpx/1"><metadata><name>Col fictif</name><link href="${href}"/>${origin ? `<extensions>${origin}</extensions>` : ""}</metadata><trk><trkseg>${pt(45, 6)}${pt(45.1, 6.1)}</trkseg></trk></gpx>`;

  it("relit la provenance d'un fichier écrit par AlpiSafe", () => {
    const origin = parseGpx(file("AlpiSafe", "https://www.camptocamp.org/routes/1")).origin;
    expect(origin).toEqual({
      source: "c2c", id: 1, name: "Col fictif", pageUrl: "https://www.camptocamp.org/routes/1",
      licence: { name: "CC-BY-SA-3.0", url: "https://creativecommons.org/licenses/by-sa/3.0/", attributionUrl: "https://www.camptocamp.org/routes/history/1/fr" },
      modified: "2024-05-01", copied: "2026-12-08", grades: [{ scale: "T (CAS)", value: "T2" }], cut: false, gaps: true,
    });
  });

  it("ignore un fichier d'un autre créateur, même avec un lien camptocamp", () => {
    expect(parseGpx(file("camptocamp", "https://www.camptocamp.org/routes/1")).origin).toBeUndefined();
  });

  it("ignore un fichier AlpiSafe sans extension", () => {
    expect(parseGpx(file("AlpiSafe", "https://www.camptocamp.org/routes/1", "")).origin).toBeUndefined();
  });

  it("ignore un lien hors camptocamp et OpenStreetMap, y compris un faux hôte", () => {
    expect(parseGpx(file("AlpiSafe", "https://exemple.org")).origin).toBeUndefined();
    expect(parseGpx(file("AlpiSafe", "https://www.camptocamp.org.exemple.org/routes/1")).origin).toBeUndefined();
  });

  it("ignore une extension incomplète ou mal formée sans casser la lecture", () => {
    const bad = ORIGIN().replace('id="1"', 'id="abc"');
    const gpx = parseGpx(file("AlpiSafe", "https://www.camptocamp.org/routes/1", bad));
    expect(gpx.origin).toBeUndefined();
    expect(gpx.segments).toHaveLength(1);
    expect(parseGpx(file("AlpiSafe", "https://www.camptocamp.org/routes/1", ORIGIN().replace(' copied="2026-12-08"', ""))).origin).toBeUndefined();
    expect(parseGpx(file("AlpiSafe", "https://www.camptocamp.org/routes/1", "<alpisafe:origin/>")).origin).toBeUndefined();
  });

  /** Chaque adresse affichée doit mener à la page de l'itinéraire chez sa source, ou au texte de sa licence. */
  const withAttr = (key: string, value: string, base = ORIGIN()) => base.replace(new RegExp(`${key}="[^"]*"`), `${key}="${value}"`);
  const read = (origin: string, href = "https://www.camptocamp.org/routes/1") => parseGpx(file("AlpiSafe", href, origin)).origin;

  it("rejette toute la provenance si l'historique n'est pas celui de l'itinéraire chez camptocamp", () => {
    expect(read(withAttr("attributionUrl", "https://evil.example/x"))).toBeUndefined();
    expect(read(withAttr("attributionUrl", "https://www.camptocamp.org.evil.example/routes/history/1/fr"))).toBeUndefined();
    expect(read(withAttr("attributionUrl", "https://www.camptocamp.org/routes/history/2/fr"))).toBeUndefined();
    expect(read(withAttr("attributionUrl", "https://www.camptocamp.org/outings/history/1/fr"))).toBeUndefined();
    expect(read(withAttr("attributionUrl", "https://www.camptocamp.org/routes/history/1/fr?x=1"))).toBeUndefined();
    expect(read(withAttr("attributionUrl", "http://www.camptocamp.org/routes/history/1/fr"))).toBeUndefined();
  });

  it("rejette toute la provenance si la licence pointe ailleurs que chez Creative Commons ou Open Data Commons", () => {
    expect(read(withAttr("licenceUrl", "https://exemple.org/licenses/by-sa/3.0/"))).toBeUndefined();
    expect(read(withAttr("licenceUrl", "https://creativecommons.org.exemple.org/licenses/by-sa/3.0/"))).toBeUndefined();
    expect(read(withAttr("licenceUrl", "https://opendatacommons.org/licenses/odbl/1-0/"))?.licence.url).toBe("https://opendatacommons.org/licenses/odbl/1-0/");
  });

  it("rejette une page qui n'est pas celle de l'itinéraire chez sa source déclarée", () => {
    expect(read(withAttr("pageUrl", "https://www.camptocamp.org/outings/1"))).toBeUndefined();
    expect(read(withAttr("pageUrl", "https://www.camptocamp.org/routes/2"))).toBeUndefined();
    expect(read(withAttr("pageUrl", "https://www.openstreetmap.org/relation/1"))).toBeUndefined();
    const osm = withAttr("source", "osm", withAttr("licenceUrl", "https://opendatacommons.org/licenses/odbl/1-0/"));
    expect(read(osm)).toBeUndefined();
    expect(read(withAttr("attributionUrl", "https://www.openstreetmap.org/relation/1", osm))).toBeUndefined();
  });

  it("rejette toute la provenance pour un jour qui n'existe pas, et accepte un 29 février bissextile", () => {
    expect(read(withAttr("modified", "2020-13-01"))).toBeUndefined();
    expect(read(withAttr("modified", "2023-02-29"))).toBeUndefined();
    expect(read(withAttr("modified", "2024-04-31"))).toBeUndefined();
    expect(read(withAttr("copied", "2026-00-10"))).toBeUndefined();
    expect(read(withAttr("copied", "2026-12-32"))).toBeUndefined();
    expect(read(withAttr("modified", "2024-02-29"))?.modified).toBe("2024-02-29");
  });

  it("relit une provenance OpenStreetMap qui mène à sa relation", () => {
    const relation = "https://www.openstreetmap.org/relation/1";
    const osm = withAttr("attributionUrl", relation, withAttr("pageUrl", relation, withAttr("source", "osm", withAttr("licenceUrl", "https://opendatacommons.org/licenses/odbl/1-0/"))));
    expect(read(osm, relation)).toMatchObject({ source: "osm", id: 1, pageUrl: relation, licence: { attributionUrl: relation } });
    expect(read(withAttr("attributionUrl", "https://www.openstreetmap.org/relation/2", osm), relation)).toBeUndefined();
    expect(read(withAttr("attributionUrl", "https://www.openstreetmap.org/user/x", osm), relation)).toBeUndefined();
  });
});

describe("apostrophes et références numériques", () => {
  it("relit &#39; et &#x27; dans un nom", () => {
    const gpx = parseGpx(wrap(`<metadata><name>Col d&#39;Arsine &#x27;x&#x27;</name></metadata><trk><trkseg>${pt(45, 6)}${pt(45.1, 6.1)}</trkseg></trk>`));
    expect(gpx.name).toBe("Col d'Arsine 'x'");
  });
});
