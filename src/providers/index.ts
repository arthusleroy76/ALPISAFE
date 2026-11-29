/**
 * Adaptateurs des fournisseurs cartographiques. Aucun identifiant secret : tout ce qui arrive ici est public.
 * Conditions, quotas et attributions : `docs/sources-et-licences.md`.
 */
export type Providers = {
  vector: { tilejson: string; glyphs: string };
  terrain: { enabled: boolean; tiles: string; maxzoom: number; tileSize: number; attribution: string };
  ign: { enabled: boolean; tiles: string; maxzoom: number; bounds: [number, number, number, number]; attribution: string };
};

const DEFAULT_OPENFREEMAP = "https://tiles.openfreemap.org";
const DEFAULT_TERRAIN = "https://tiles.mapterhorn.com/{z}/{x}/{y}.webp";

/** WMTS public de la Géoplateforme : fond « Plan IGN », sans clé. Le SCAN 25 (clé et licence) n'est pas branché. */
const IGN_PLAN =
  "https://data.geopf.fr/wmts?SERVICE=WMTS&REQUEST=GetTile&VERSION=1.0.0&LAYER=GEOGRAPHICALGRIDSYSTEMS.PLANIGNV2" +
  "&STYLE=normal&TILEMATRIXSET=PM&TILEMATRIX={z}&TILEROW={y}&TILECOL={x}&FORMAT=image/png";

export function createProviders(env: Record<string, string | undefined>): Providers {
  const openFreeMap = (env.NEXT_PUBLIC_OPENFREEMAP_URL || DEFAULT_OPENFREEMAP).replace(/\/+$/, "");
  const terrain = env.NEXT_PUBLIC_TERRAIN_TILES || DEFAULT_TERRAIN;
  return {
    vector: { tilejson: `${openFreeMap}/planet`, glyphs: `${openFreeMap}/fonts/{fontstack}/{range}.pbf` },
    terrain: {
      enabled: terrain !== "off",
      tiles: terrain,
      maxzoom: 14,
      tileSize: 512,
      attribution:
        env.NEXT_PUBLIC_TERRAIN_ATTRIBUTION || 'Relief : <a href="https://mapterhorn.com/attribution" target="_blank" rel="noopener">© Mapterhorn</a>',
    },
    ign: {
      enabled: env.NEXT_PUBLIC_IGN_ENABLED !== "false",
      tiles: IGN_PLAN,
      maxzoom: 19,
      bounds: [-5.6, 41.2, 9.8, 51.2],
      attribution: 'Fond : <a href="https://www.ign.fr" target="_blank" rel="noopener">© IGN – Plan IGN</a>',
    },
  };
}

/** Configuration lue au moment du build (les variables `NEXT_PUBLIC_*` sont recopiées une à une par Next.js). */
export const providers = createProviders({
  NEXT_PUBLIC_OPENFREEMAP_URL: process.env.NEXT_PUBLIC_OPENFREEMAP_URL,
  NEXT_PUBLIC_TERRAIN_TILES: process.env.NEXT_PUBLIC_TERRAIN_TILES,
  NEXT_PUBLIC_TERRAIN_ATTRIBUTION: process.env.NEXT_PUBLIC_TERRAIN_ATTRIBUTION,
  NEXT_PUBLIC_IGN_ENABLED: process.env.NEXT_PUBLIC_IGN_ENABLED,
});
