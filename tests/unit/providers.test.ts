import { describe, expect, it } from "vitest";
import { createProviders } from "@/providers";

describe("createProviders", () => {
  it("fonctionne sans aucune clé, avec l'IGN ouvert et le relief par défaut", () => {
    const p = createProviders({});
    expect(p.ign.enabled).toBe(true);
    expect(p.ign.tiles).toContain("data.geopf.fr/wmts");
    expect(p.ign.tiles).toContain("TILEMATRIX={z}&TILEROW={y}&TILECOL={x}");
    expect(p.terrain.enabled).toBe(true);
    expect(p.terrain.tiles).toBe("https://tiles.mapterhorn.com/{z}/{x}/{y}.webp");
    expect(p.vector.tilejson).toBe("https://tiles.openfreemap.org/planet");
  });
  it("permet de couper l'IGN ou le relief, ou de changer de fournisseur", () => {
    const p = createProviders({ NEXT_PUBLIC_IGN_ENABLED: "false", NEXT_PUBLIC_TERRAIN_TILES: "off", NEXT_PUBLIC_OPENFREEMAP_URL: "https://tuiles.exemple.test/" });
    expect(p.ign.enabled).toBe(false);
    expect(p.terrain.enabled).toBe(false);
    expect(p.vector.tilejson).toBe("https://tuiles.exemple.test/planet");
  });
});
