import { describe, expect, it } from "vitest";
import {
  dwdFrames, dwdLegendUrl, dwdTileUrl, parseRainviewer, rainviewerTileUrl, RAINVIEWER_HOST, WEATHER_LAYERS, weatherLayerById,
} from "@/domain/weather/layers";

describe("couches météo animées", () => {
  it("liste 5 couches, chacune avec sa nature et sa source", () => {
    expect(WEATHER_LAYERS).toHaveLength(5);
    expect(WEATHER_LAYERS.map((l) => l.id)).toEqual(["radar", "rain", "snow", "wind", "temp"]);
    expect(weatherLayerById("radar").source).toBe("rainviewer");
    expect(weatherLayerById("radar").nature).toBe("observation");
    for (const layer of WEATHER_LAYERS.filter((l) => l.source === "dwd")) {
      expect(layer.nature).toBe("prevision");
      expect(layer.layer).toMatch(/^dwd:/);
    }
  });
});

describe("dwdFrames", () => {
  it("donne 24 heures rondes UTC à partir de l'heure en cours", () => {
    const now = new Date("2026-12-14T15:42:07.123Z");
    const frames = dwdFrames(now);
    expect(frames).toHaveLength(24);
    expect(frames[0]).toBe("2026-12-14T15:00:00Z");
    expect(frames[1]).toBe("2026-12-14T16:00:00Z");
    expect(frames.at(-1)).toBe("2026-12-15T14:00:00Z");
  });
});

describe("dwdTileUrl et dwdLegendUrl", () => {
  const base = "https://maps.dwd.de/geoserver/dwd/wms";
  it("construit une tuile WMS avec le gabarit MapLibre et l'heure demandée", () => {
    const url = dwdTileUrl(base, "dwd:Icon-eu_reg00625_fd_sl_TOTPREC01H", "2026-12-14T15:00:00Z");
    expect(url).toContain("request=GetMap");
    expect(url).toContain("layers=dwd:Icon-eu_reg00625_fd_sl_TOTPREC01H");
    expect(url).toContain("crs=EPSG:3857");
    expect(url).toContain("bbox={bbox-epsg-3857}");
    expect(url).toContain("time=2026-12-14T15:00:00Z");
  });
  it("construit l'adresse de la légende", () => {
    const url = dwdLegendUrl(base, "dwd:Icon-eu_reg00625_fd_sl_TOTPREC01H");
    expect(url).toContain("request=GetLegendGraphic");
    expect(url).toContain("layer=dwd:Icon-eu_reg00625_fd_sl_TOTPREC01H");
  });
});

describe("parseRainviewer", () => {
  const valid = { host: RAINVIEWER_HOST, radar: { past: [{ time: 200, path: "/v2/radar/200" }, { time: 100, path: "/v2/radar/100" }], nowcast: [] } };
  it("garde les images passées, triées par heure", () => {
    const parsed = parseRainviewer(valid);
    expect(parsed).toEqual({ host: RAINVIEWER_HOST, frames: [{ time: 100, path: "/v2/radar/100" }, { time: 200, path: "/v2/radar/200" }] });
  });
  it("refuse un autre hôte que celui vérifié", () => {
    expect(parseRainviewer({ ...valid, host: "https://autre-hote.test" })).toBeNull();
  });
  it("refuse une réponse mal formée", () => {
    expect(parseRainviewer(null)).toBeNull();
    expect(parseRainviewer({})).toBeNull();
    expect(parseRainviewer({ host: RAINVIEWER_HOST })).toBeNull();
    expect(parseRainviewer({ host: RAINVIEWER_HOST, radar: {} })).toBeNull();
    expect(parseRainviewer({ host: RAINVIEWER_HOST, radar: { past: [{ time: "100", path: "/a" }] } })).toBeNull();
  });
});

describe("rainviewerTileUrl", () => {
  it("construit la tuile à la palette Universal Blue, lissée, avec la neige", () => {
    expect(rainviewerTileUrl(RAINVIEWER_HOST, "/v2/radar/100")).toBe(`${RAINVIEWER_HOST}/v2/radar/100/256/{z}/{x}/{y}/2/1_1.png`);
  });
});
