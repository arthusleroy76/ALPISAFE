import { describe, expect, it } from "vitest";
import { resolveBasemap } from "@/features/carte/logique/basemap";
import { layerNotice, RELIEF_MIN_ZOOM, TRACES_MIN_ZOOM } from "@/features/carte/logique/ign-layers";
import { DEFAULT_LAYERS } from "@/features/carte/style/layers";
import { buildStyle, type StyleInput } from "@/features/carte/style/style";
import { createProviders } from "@/shared/providers";
import { browserOrigins } from "@/shared/securite/csp";
import { parsePreferences } from "@/shared/stockage/preferences";
import { getDirection } from "@/ui/styles/directions";
import { ACTIVE_DIRECTION } from "@/ui/styles/tokens";

const providers = createProviders({});
const ecrins = { lng: 6.33, lat: 44.92 };
const valais = { lng: 7.72, lat: 45.99 };

const input = (over: Partial<StyleInput> = {}): StyleInput => ({
  palette: getDirection(ACTIVE_DIRECTION).light, providers, basemap: "topo-alpes", terrain: false, layers: DEFAULT_LAYERS,
  contourTiles: null, demTiles: null, segments: [], waypoints: [], variant: [], preview: [], ...over,
});
const ids = (over: Partial<StyleInput>) => buildStyle(input(over)).layers.map((l) => l.id);

describe("couches IGN : éteintes par défaut", () => {
  it("n'ajoute ni source ni couche tant que rien n'est choisi", () => {
    const style = buildStyle(input());
    for (const id of ["ign-photo", "ign-traces", "ign-relief"]) {
      expect(style.sources[id]).toBeUndefined();
      expect(style.layers.map((l) => l.id)).not.toContain(id);
    }
    expect(DEFAULT_LAYERS.ignTraces).toBe(false);
    expect(DEFAULT_LAYERS.ignRelief).toBe(false);
  });

  it("prend les tuiles du WMTS public, sans clé, avec les zooms publiés par l'IGN", () => {
    for (const [provider, layer, format, maxzoom] of [
      [providers.ignPhoto, "ORTHOIMAGERY.ORTHOPHOTOS", "image/jpeg", 19],
      [providers.ignTraces, "TRACES.RANDO.HIVERNALE", "image/png", 16],
      [providers.ignRelief, "IGNF_LIDAR-HD_MNT_ELEVATION.ELEVATIONGRIDCOVERAGE.SHADOW", "image/png", 18],
    ] as const) {
      expect(provider.tiles).toContain(`LAYER=${layer}&`);
      expect(provider.tiles).toContain(`FORMAT=${format}`);
      expect(provider.tiles).not.toContain("apikey");
      expect(provider.maxzoom).toBe(maxzoom);
      expect(provider.attribution).toContain("IGN");
    }
    expect(providers.ignTraces.attribution).toContain("Petzl");
  });
});

describe("photo aérienne en fond", () => {
  it("remplace le Plan IGN et les surfaces de Topo Alpes, sous les traces", () => {
    const style = buildStyle(input({ basemap: "photo" }));
    const order = style.layers.map((l) => l.id);
    expect(order.indexOf("ign-photo")).toBeLessThan(order.indexOf("gpx-line"));
    for (const layer of style.layers) {
      if (layer.id === "ign" || (layer.metadata as { basemap?: string } | undefined)?.basemap) {
        expect(layer.layout?.visibility, layer.id).toBe("none");
      }
    }
  });

  it("se replie sur Topo Alpes hors de France, en panne ou coupée", () => {
    const ask = { preference: "photo" as const, ignStatus: "ok" as const };
    expect(resolveBasemap({ ...ask, center: ecrins, photoStatus: "ok" })).toEqual({ active: "photo", reason: null });
    expect(resolveBasemap({ ...ask, center: valais, photoStatus: "ok" })).toEqual({ active: "topo-alpes", reason: "outside-coverage" });
    expect(resolveBasemap({ ...ask, center: ecrins, photoStatus: "unavailable" })).toEqual({ active: "topo-alpes", reason: "unavailable" });
    expect(resolveBasemap({ ...ask, center: ecrins, photoStatus: "disabled" })).toEqual({ active: "topo-alpes", reason: "disabled" });
  });

  it("une panne de la photo ne touche pas le Plan IGN", () => {
    expect(resolveBasemap({ preference: "ign", center: ecrins, ignStatus: "ok", photoStatus: "unavailable" })).toEqual({ active: "ign", reason: null });
  });

  it("le choix du fond est mémorisé", () => {
    expect(parsePreferences(JSON.stringify({ basemap: "photo" })).basemap).toBe("photo");
  });
});

describe("traces hivernales et relief LiDAR, par-dessus le fond", () => {
  const layers = { ...DEFAULT_LAYERS, ignTraces: true, ignRelief: true };

  it.each(["topo-alpes", "ign", "photo"] as const)("se posent sur le fond %s, les traces de la personne au-dessus", (basemap) => {
    const order = ids({ basemap, layers });
    expect(order.indexOf("ign-relief")).toBeGreaterThan(order.indexOf("ign"));
    expect(order.indexOf("ign-traces")).toBeGreaterThan(order.indexOf("path"));
    expect(order.indexOf("ign-traces")).toBeLessThan(order.indexOf("gpx-line"));
    expect(order.indexOf("ign-relief")).toBeLessThan(order.indexOf("ign-traces"));
  });

  it("se coupent par leur variable", () => {
    const off = createProviders({ NEXT_PUBLIC_IGN_TRACES_ENABLED: "false", NEXT_PUBLIC_IGN_RELIEF_ENABLED: "false", NEXT_PUBLIC_IGN_PHOTO_ENABLED: "false" });
    expect(off.ignPhoto.enabled).toBe(false);
    const style = buildStyle(input({ providers: off, layers, basemap: "photo" }));
    for (const id of ["ign-photo", "ign-traces", "ign-relief"]) expect(style.sources[id]).toBeUndefined();
  });

  it("l'origine de la Géoplateforme reste autorisée même si le Plan IGN et les pentes sont coupés", () => {
    const only = createProviders({ NEXT_PUBLIC_IGN_ENABLED: "false", NEXT_PUBLIC_IGN_SLOPES_ENABLED: "false" });
    expect(browserOrigins(only)).toContain("https://data.geopf.fr");
  });

  it("les traces attendent le zoom 11 : en dessous, elles couvrent la carte", () => {
    expect(TRACES_MIN_ZOOM).toBe(11);
  });

  it("disent pourquoi elles ne montrent rien", () => {
    const shown = { on: true, center: ecrins, zoom: 13, minZoom: TRACES_MIN_ZOOM, failed: false };
    expect(layerNotice(shown)).toBeNull();
    expect(layerNotice({ ...shown, on: false, failed: true })).toBeNull();
    expect(layerNotice({ ...shown, center: valais })).toBe("outside-coverage");
    expect(layerNotice({ ...shown, zoom: TRACES_MIN_ZOOM - 0.1 })).toBe("zoom");
    expect(layerNotice({ ...shown, zoom: 11.5, minZoom: RELIEF_MIN_ZOOM })).toBe("zoom");
    expect(layerNotice({ ...shown, failed: true })).toBe("incomplete");
  });
});
