import { describe, expect, it } from "vitest";
import { isInSwitzerland, resolveBasemap } from "@/features/carte/logique/basemap";
import { layerNotice, SWISS_ROUTES_MIN_ZOOM } from "@/features/carte/logique/ign-layers";
import { DEFAULT_LAYERS } from "@/features/carte/style/layers";
import { buildStyle, type StyleInput } from "@/features/carte/style/style";
import { createProviders } from "@/shared/providers";
import { browserOrigins } from "@/shared/securite/csp";
import { getDirection } from "@/ui/styles/directions";
import { ACTIVE_DIRECTION } from "@/ui/styles/tokens";

const providers = createProviders({});
const chamonix = { lng: 6.87, lat: 45.92 };
const valais = { lng: 7.72, lat: 45.99 };
const dolomites = { lng: 11.85, lat: 46.44 };

const input = (over: Partial<StyleInput> = {}): StyleInput => ({
  palette: getDirection(ACTIVE_DIRECTION).light, providers, basemap: "topo-alpes", terrain: false, layers: DEFAULT_LAYERS,
  contourTiles: null, demTiles: null, segments: [], waypoints: [], variant: [], preview: [], ...over,
});
const SOURCES = ["swiss-map", "swiss-photo", "swiss-ski", "swiss-snowshoe"];

describe("isInSwitzerland", () => {
  it.each([["le Valais", 7.72, 45.99], ["Berne", 7.45, 46.95], ["l'Engadine", 9.85, 46.5], ["Lugano", 8.95, 46.0], ["les Alpes de Glaris", 9.0, 46.9]] as const)("contient %s", (_n, lng, lat) => expect(isInSwitzerland(lng, lat)).toBe(true));
  it.each([["Chamonix", 6.87, 45.92], ["Aoste", 7.32, 45.74], ["Milan", 9.19, 45.46], ["Innsbruck", 11.4, 47.27], ["Annecy", 6.13, 45.9]] as const)("ne contient pas %s", (_n, lng, lat) => expect(isInSwitzerland(lng, lat)).toBe(false));
});

describe("le choix « carte détaillée » ou « photo » sert la source du pays", () => {
  const ok = { ignStatus: "ok", photoStatus: "ok", swissMapStatus: "ok", swissPhotoStatus: "ok" } as const;

  it("montre swisstopo en Suisse, l'IGN en France, Topo Alpes ailleurs", () => {
    expect(resolveBasemap({ ...ok, preference: "ign", center: valais })).toEqual({ active: "swiss-map", reason: null });
    expect(resolveBasemap({ ...ok, preference: "photo", center: valais })).toEqual({ active: "swiss-photo", reason: null });
    expect(resolveBasemap({ ...ok, preference: "ign", center: chamonix })).toEqual({ active: "ign", reason: null });
    expect(resolveBasemap({ ...ok, preference: "ign", center: dolomites })).toEqual({ active: "topo-alpes", reason: "outside-coverage" });
    expect(resolveBasemap({ ...ok, preference: "topo-alpes", center: valais })).toEqual({ active: "topo-alpes", reason: null });
  });

  it("ne mêle pas les pannes des deux pays", () => {
    expect(resolveBasemap({ ...ok, preference: "ign", center: valais, ignStatus: "unavailable" })).toEqual({ active: "swiss-map", reason: null });
    expect(resolveBasemap({ ...ok, preference: "ign", center: valais, swissMapStatus: "unavailable" })).toEqual({ active: "topo-alpes", reason: "unavailable" });
    expect(resolveBasemap({ ...ok, preference: "ign", center: chamonix, swissMapStatus: "unavailable" })).toEqual({ active: "ign", reason: null });
  });

  it("sans swisstopo, la Suisse reste hors couverture", () => {
    expect(resolveBasemap({ preference: "ign", center: valais, ignStatus: "ok" })).toEqual({ active: "topo-alpes", reason: "outside-coverage" });
  });
});

describe("couches swisstopo dans le style", () => {
  it("ne demandent rien tant que rien n'est choisi", () => {
    const style = buildStyle(input());
    for (const id of SOURCES) expect(style.sources[id]).toBeUndefined();
    expect(DEFAULT_LAYERS.swissRoutes).toBe(false);
  });

  it.each(["swiss-map", "swiss-photo"] as const)("posent le fond %s sous la trace et masquent Topo Alpes", (basemap) => {
    const style = buildStyle(input({ basemap }));
    const order = style.layers.map((l) => l.id);
    expect(order.indexOf(basemap)).toBeGreaterThan(-1);
    expect(order.indexOf(basemap)).toBeLessThan(order.indexOf("gpx-line"));
    for (const layer of style.layers) {
      if (layer.id === "ign" || (layer.metadata as { basemap?: string } | undefined)?.basemap) expect(layer.layout?.visibility, layer.id).toBe("none");
    }
  });

  it("posent les itinéraires à ski et à raquettes au-dessus des chemins, sous la trace de la personne", () => {
    const order = buildStyle(input({ layers: { ...DEFAULT_LAYERS, swissRoutes: true } })).layers.map((l) => l.id);
    for (const id of ["swiss-ski", "swiss-snowshoe"]) {
      expect(order.indexOf(id)).toBeGreaterThan(order.indexOf("path"));
      expect(order.indexOf(id)).toBeLessThan(order.indexOf("gpx-line"));
    }
  });

  it("prennent les tuiles publiques aux noms lus dans le GetCapabilities, créditées swisstopo", () => {
    for (const [provider, layer, format] of [
      [providers.swissMap, "ch.swisstopo.pixelkarte-farbe", "jpeg"],
      [providers.swissPhoto, "ch.swisstopo.swissimage-product", "jpeg"],
      [providers.swissSki, "ch.swisstopo-karto.skitouren", "png"],
      [providers.swissSnowshoe, "ch.swisstopo-karto.schneeschuhrouten", "png"],
    ] as const) {
      expect(provider.tiles).toBe(`https://wmts.geo.admin.ch/1.0.0/${layer}/default/current/3857/{z}/{x}/{y}.${format}`);
      expect(provider.attribution).toContain("© swisstopo");
    }
    expect(providers.swissSki.attribution).toContain("CAS");
    expect(browserOrigins(providers)).toContain("https://wmts.geo.admin.ch");
  });

  it("se coupent par leurs variables", () => {
    const off = createProviders({ NEXT_PUBLIC_SWISSTOPO_MAP_ENABLED: "false", NEXT_PUBLIC_SWISSTOPO_PHOTO_ENABLED: "false", NEXT_PUBLIC_SWISSTOPO_ROUTES_ENABLED: "false" });
    const style = buildStyle(input({ providers: off, basemap: "swiss-map", layers: { ...DEFAULT_LAYERS, swissRoutes: true } }));
    for (const id of SOURCES) expect(style.sources[id]).toBeUndefined();
    expect(browserOrigins(off)).not.toContain("https://wmts.geo.admin.ch");
  });

  it("disent pourquoi les itinéraires ne se voient pas", () => {
    const shown = { on: true, center: valais, zoom: 13, minZoom: SWISS_ROUTES_MIN_ZOOM, failed: false, covers: isInSwitzerland };
    expect(layerNotice(shown)).toBeNull();
    expect(layerNotice({ ...shown, center: chamonix })).toBe("outside-coverage");
    expect(layerNotice({ ...shown, zoom: SWISS_ROUTES_MIN_ZOOM - 0.1 })).toBe("zoom");
    expect(layerNotice({ ...shown, failed: true })).toBe("incomplete");
  });
});
