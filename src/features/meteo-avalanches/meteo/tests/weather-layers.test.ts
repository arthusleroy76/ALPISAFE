import { describe, expect, it } from "vitest";
import {
  dwdFrames, dwdLegendUrl, dwdTileUrl, eumetviewAttributionText, eumetviewFrames, eumetviewRefresh, eumetviewTileUrl, EUMETVIEW_FRAME_COUNT,
  GIBS_DEFAULT_FRAME, GIBS_SNOW_LAYER, gibsFrames, gibsTileUrl, parseRainviewer, rainviewerTileUrl, RAINVIEWER_HOST, WEATHER_LAYERS, weatherLayerById,
} from "@/features/meteo-avalanches/meteo/logique/layers";

describe("couches météo animées", () => {
  it("liste 7 couches, chacune avec sa nature et sa source", () => {
    expect(WEATHER_LAYERS).toHaveLength(7);
    expect(WEATHER_LAYERS.map((l) => l.id)).toEqual(["clouds", "snowcover", "radar", "rain", "snow", "wind", "temp"]);
    expect(weatherLayerById("clouds")).toMatchObject({ source: "eumetsat", nature: "satellite", label: "Nuages (satellite)" });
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

describe("eumetviewFrames", () => {
  it("donne 13 images, une toutes les 30 min sur 6 h, la plus récente à maintenant moins 30 min arrondi à la demi-heure", () => {
    const frames = eumetviewFrames(new Date("2026-12-18T10:35:12.500Z"));
    expect(frames).toHaveLength(EUMETVIEW_FRAME_COUNT);
    expect(EUMETVIEW_FRAME_COUNT).toBe(13);
    expect(frames[0]).toBe("2026-12-18T04:00:00Z");
    expect(frames.at(-1)).toBe("2026-12-18T10:00:00Z");
    expect(frames[1]).toBe("2026-12-18T04:30:00Z");
  });
  it("arrondit vers le bas, pile à la demi-heure comprise", () => {
    expect(eumetviewFrames(new Date("2026-12-18T11:00:00Z")).at(-1)).toBe("2026-12-18T10:30:00Z");
    expect(eumetviewFrames(new Date("2026-12-18T10:59:59Z")).at(-1)).toBe("2026-12-18T10:00:00Z");
    expect(eumetviewFrames(new Date("2026-12-18T10:29:59Z")).at(-1)).toBe("2026-12-18T09:30:00Z");
  });
  it("passe l'heure et minuit UTC sans bavure", () => {
    const frames = eumetviewFrames(new Date("2026-12-19T00:10:00Z"));
    expect(frames.at(-1)).toBe("2026-12-18T23:30:00Z");
    expect(frames[0]).toBe("2026-12-18T17:30:00Z");
    expect(frames.every((time) => /^\d{4}-\d{2}-\d{2}T\d{2}:(00|30):00Z$/.test(time))).toBe(true);
    const crossing = eumetviewFrames(new Date("2027-01-01T01:00:00Z"));
    expect(crossing[0]).toBe("2026-12-31T18:30:00Z");
    expect(crossing.at(-1)).toBe("2027-01-01T00:30:00Z");
  });
  it("recule d'exactement 30 min pile à la demi-heure, et de 30 à 59 min en dehors", () => {
    const gap = (now: string) => new Date(now).getTime() - new Date(eumetviewFrames(new Date(now)).at(-1)!).getTime();
    expect(gap("2026-12-18T10:30:00Z")).toBe(30 * 60_000);
    expect(gap("2026-12-18T11:00:00Z")).toBe(30 * 60_000);
    expect(gap("2026-12-18T10:44:00Z")).toBe(44 * 60_000);
    expect(gap("2026-12-18T10:59:59Z")).toBe(59 * 60_000 + 59_000);
  });
});

describe("eumetviewTileUrl", () => {
  const base = "https://view.eumetsat.int/geoserver/wms";
  it("demande une tuile Geo Colour de 512 px en JPEG, EPSG:3857, à l'heure passée", () => {
    const url = eumetviewTileUrl(base, "2026-12-18T10:00:00Z");
    expect(url).toContain("layers=mtg_fd:rgb_geocolour");
    expect(url).toContain("format=image/jpeg");
    expect(url).toContain("crs=EPSG:3857");
    expect(url).toContain("width=512&height=512");
    expect(url).toContain("bbox={bbox-epsg-3857}");
    expect(url).toContain("time=2026-12-18T10:00:00Z");
    expect(url).not.toContain("transparent");
  });
});

describe("eumetviewAttributionText", () => {
  it("dit « modifiées » et l'année de l'image", () => {
    expect(eumetviewAttributionText("2026-12-18T10:00:00Z")).toBe("Contient des données Meteosat modifiées d’EUMETSAT, 2026");
    expect(eumetviewAttributionText("2027-01-01T00:30:00Z")).toBe("Contient des données Meteosat modifiées d’EUMETSAT, 2027");
  });
  it("sans heure connue, reste sur le texte sans année inventée", () => {
    expect(eumetviewAttributionText(undefined)).toBe("Contient des données Meteosat modifiées d’EUMETSAT");
  });
});

describe("eumetviewRefresh", () => {
  const at = (iso: string) => eumetviewFrames(new Date(iso));
  const first = at("2026-12-18T10:35:00Z"); // 04:00 à 10:00
  const last = first.length - 1;

  it("ne change rien tant que la fenêtre est la même", () => {
    expect(eumetviewRefresh(first, 4, new Date("2026-12-18T10:50:00Z"))).toEqual({ times: first, index: 4 });
  });
  it("sur la dernière image, reste sur la dernière image de la nouvelle fenêtre", () => {
    const next = eumetviewRefresh(first, last, new Date("2026-12-18T11:05:00Z"));
    expect(next.times.at(-1)).toBe("2026-12-18T10:30:00Z");
    expect(next.index).toBe(last);
  });
  it("sur une image plus ancienne, garde la même heure tant qu'elle est dans la fenêtre", () => {
    const next = eumetviewRefresh(first, 5, new Date("2026-12-18T11:05:00Z"));
    expect(first[5]).toBe("2026-12-18T06:30:00Z");
    expect(next.times[next.index]).toBe("2026-12-18T06:30:00Z");
    expect(next.index).toBe(4);
  });
  it("si l'heure regardée sort de la fenêtre, prend la plus ancienne image disponible", () => {
    const next = eumetviewRefresh(first, 0, new Date("2026-12-18T11:05:00Z"));
    expect(next.index).toBe(0);
    expect(next.times[0]).toBe("2026-12-18T04:30:00Z");
  });
  it("sans heures encore calculées, calcule la fenêtre et prend la dernière image", () => {
    const next = eumetviewRefresh([], 0, new Date("2026-12-18T10:35:00Z"));
    expect(next.times).toEqual(first);
    expect(next.index).toBe(last);
  });
});

describe("neige vue du satellite (NASA GIBS)", () => {
  it("est une observation par satellite, au niveau 8 au maximum, créditée comme la NASA le demande", () => {
    expect(weatherLayerById("snowcover")).toMatchObject({ source: "gibs", nature: "satellite-neige", label: "Neige vue du satellite (VIIRS, NASA)", maxzoom: 8 });
    expect(weatherLayerById("snowcover").acknowledgement).toContain("NASA's Global Imagery Browse Services (GIBS)");
    expect(weatherLayerById("snowcover").attributionText.length, "le crédit sur la carte reste court").toBeLessThan(40);
  });

  it("décale la teinte de la seule couche neige : le jaune et le rouge restent au degré d'un bulletin", () => {
    expect(weatherLayerById("snowcover").paint).toEqual({ "raster-hue-rotate": 200, "raster-contrast": 0.3, "raster-brightness-max": 0.85 });
    expect(WEATHER_LAYERS.filter((layer) => layer.paint).map((layer) => layer.id)).toEqual(["snowcover"]);
  });

  it("donne les jours UTC de J-5 à J, et ouvre sur la veille", () => {
    const days = gibsFrames(new Date("2026-12-27T23:59:59Z"));
    expect(days).toEqual(["2026-12-22", "2026-12-23", "2026-12-24", "2026-12-25", "2026-12-26", "2026-12-27"]);
    expect(days[GIBS_DEFAULT_FRAME]).toBe("2026-12-26");
  });

  it("passe d'une année à l'autre", () => {
    expect(gibsFrames(new Date("2027-01-02T00:00:00Z"))[0]).toBe("2026-12-28");
  });

  it("bâtit la tuile dans l'ordre WMTS : niveau, ligne, colonne", () => {
    expect(gibsTileUrl("https://gibs.earthdata.nasa.gov/wmts/epsg3857/best", GIBS_SNOW_LAYER, "2026-12-26")).toBe(
      "https://gibs.earthdata.nasa.gov/wmts/epsg3857/best/VIIRS_NOAA20_NDSI_Snow_Cover/default/2026-12-26/GoogleMapsCompatible_Level8/{z}/{y}/{x}.png",
    );
  });
});
