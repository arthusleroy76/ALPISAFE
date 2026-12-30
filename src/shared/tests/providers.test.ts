import { readFileSync } from "node:fs";
import { afterEach, describe, expect, it, vi } from "vitest";
import { createProviders } from "@/shared/providers";

describe("réglages transmis au registre", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.resetModules();
  });

  it("transmet chaque réglage lu, sous son propre nom", () => {
    const source = readFileSync("src/shared/providers/index.ts", "utf8");
    const read = new Set([...source.matchAll(/(?<!process\.)\benv\.(NEXT_PUBLIC_\w+)/g)].map(([, name]) => name));
    const passed = [...source.matchAll(/^ {2}(NEXT_PUBLIC_\w+): process\.env\.(NEXT_PUBLIC_\w+),$/gm)];
    expect(passed.filter(([, name, from]) => name !== from)).toEqual([]);
    expect(passed.map(([, name]) => name).sort()).toEqual([...read].sort());
  });

  it("coupe vraiment les stations de neige, les zones et les tracés officiels", async () => {
    for (const name of ["SLF_SNOW", "MF_NIVO", "APICARTO", "SWISS_ZONES", "PACA_ROUTES", "HG_ROUTES", "NAVARRE_ROUTES"]) vi.stubEnv(`NEXT_PUBLIC_${name}_URL`, "off");
    vi.resetModules();
    const { providers } = await import("@/shared/providers");
    const { snowStations, nivoFr, zones, routes } = providers;
    expect([snowStations, nivoFr, zones.fr, zones.ch, routes.paca, routes.hg, routes.nav].map((source) => source?.enabled)).toEqual(Array(7).fill(false));
    expect(routes.ch.enabled).toBe(true);
  });
});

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
  it("cherche les lieux à l'IGN et dans OpenStreetMap, chaque service pouvant être coupé ou remplacé", () => {
    expect(createProviders({}).search).toEqual({
      ign: { enabled: true, url: "https://data.geopf.fr/geocodage" },
      osm: { enabled: true, url: "https://photon.komoot.io" },
    });
    const p = createProviders({ NEXT_PUBLIC_IGN_SEARCH_URL: "off", NEXT_PUBLIC_PHOTON_URL: "https://lieux.exemple.test/" });
    expect(p.search.ign.enabled).toBe(false);
    expect(p.search.osm).toEqual({ enabled: true, url: "https://lieux.exemple.test" });
  });
  it("propose la carte des pentes de l'IGN, coupable sans toucher au fond", () => {
    const { slopes } = createProviders({});
    expect(slopes.enabled).toBe(true);
    expect(slopes.tiles).toContain("data.geopf.fr/wmts");
    expect(slopes.tiles).toContain("LAYER=GEOGRAPHICALGRIDSYSTEMS.SLOPES.MOUNTAIN&STYLE=normal&TILEMATRIXSET=PM");
    expect(slopes.tiles).toContain("TILEMATRIX={z}&TILEROW={y}&TILECOL={x}&FORMAT=image/png");
    expect(slopes.maxzoom).toBe(16);
    expect(slopes.bounds).toEqual(createProviders({}).ign.bounds);
    // Courte : sur téléphone, les sources doivent tenir en deux lignes.
    expect(slopes.attribution.replace(/<[^>]+>/g, "")).toBe("Pentes : © IGN");
    const cut = createProviders({ NEXT_PUBLIC_IGN_SLOPES_ENABLED: "false" });
    expect(cut.slopes.enabled).toBe(false);
    expect(cut.ign.enabled).toBe(true);
    expect(createProviders({ NEXT_PUBLIC_IGN_ENABLED: "false" }).slopes.enabled).toBe(true);
  });
  it("demande la météo à l'offre gratuite d'Open-Meteo, coupable ou remplaçable", () => {
    expect(createProviders({}).weather).toEqual({ enabled: true, url: "https://api.open-meteo.com" });
    expect(createProviders({ NEXT_PUBLIC_OPEN_METEO_URL: "off" }).weather.enabled).toBe(false);
    expect(createProviders({ NEXT_PUBLIC_OPEN_METEO_URL: "https://meteo.exemple.test/" }).weather).toEqual({ enabled: true, url: "https://meteo.exemple.test" });
  });
  it("relaie les postes nivo de Météo-France, qu'on peut couper", () => {
    expect(createProviders({}).nivoFr).toEqual({ enabled: true, url: "https://meteofrance.s3.sbg.io.cloud.ovh.net/data/OBS/NIVOSE" });
    expect(createProviders({ NEXT_PUBLIC_MF_NIVO_URL: "off" }).nivoFr.enabled).toBe(false);
  });
  it("lit les fichiers des stations de MétéoSuisse, qu'on peut couper", () => {
    expect(createProviders({}).meteoSwiss).toEqual({ enabled: true, url: "https://data.geo.admin.ch/ch.meteoschweiz.ogd-smn" });
    expect(createProviders({ NEXT_PUBLIC_METEOSWISS_SMN_URL: "off" }).meteoSwiss.enabled).toBe(false);
    expect(createProviders({ NEXT_PUBLIC_TYROL_STATIONS_URL: "off" }).tyrolStations.enabled).toBe(false);
    expect(createProviders({ NEXT_PUBLIC_BOLZANO_METEO_URL: "off" }).bolzano.enabled).toBe(false);
    expect(createProviders({ NEXT_PUBLIC_PIEMONTE_METEO_URL: "off" }).piemonte.enabled).toBe(false);
    expect(createProviders({ NEXT_PUBLIC_METEOTRENTINO_URL: "off" }).trentino.enabled).toBe(false);
    expect(createProviders({ NEXT_PUBLIC_GEOSPHERE_URL: "off" }).geosphere.enabled).toBe(false);
  });
  it("donne les adresses par défaut des stations d'Autriche et d'Italie", () => {
    const { tyrolStations, geosphere, bolzano, piemonte, trentino } = createProviders({});
    expect(tyrolStations).toEqual({ enabled: true, url: "https://wiski.tirol.gv.at/lawine/produkte/ogd.geojson" });
    expect(geosphere).toEqual({ enabled: true, url: "https://dataset.api.hub.geosphere.at/v1/station" });
    expect(bolzano).toEqual({ enabled: true, url: "https://geoservices.buergernetz.bz.it/services/meteo/v1" });
    expect(piemonte).toEqual({ enabled: true, url: "https://utility.arpa.piemonte.it/api_realtime" });
    expect(trentino).toEqual({ enabled: true, url: "https://dati.meteotrentino.it/service.asmx" });
  });
  it("relaie les mesures de neige du SLF, qu'on peut couper", () => {
    expect(createProviders({}).snowStations).toEqual({ enabled: true, url: "https://measurement-api.slf.ch/public/api/imis" });
    expect(createProviders({ NEXT_PUBLIC_SLF_SNOW_URL: "off" }).snowStations.enabled).toBe(false);
  });
  it("relaie les stations hydrométriques de Hub'Eau, qu'on peut couper", () => {
    expect(createProviders({}).hubeau).toEqual({ enabled: true, url: "https://hubeau.eaufrance.fr/api/v2/hydrometrie" });
    expect(createProviders({ NEXT_PUBLIC_HUBEAU_URL: "off" }).hubeau.enabled).toBe(false);
  });
  it("relaie les cours d'eau de Suisse et d'Autriche et la vigilance crues, chacun coupable", () => {
    const p = createProviders({});
    expect(p.hydroCh).toEqual({ enabled: true, url: "https://lindas.admin.ch/query" });
    expect(p.hydroAt).toEqual({ enabled: true, url: "https://gis.lfrz.gv.at/api/geodata/i000501/ogc/features/v1" });
    expect(p.vigicrues).toEqual({ enabled: true, url: "https://www.vigicrues.gouv.fr/services/InfoVigiCru.geojson" });
    const cut = createProviders({ NEXT_PUBLIC_LINDAS_URL: "off", NEXT_PUBLIC_PEGEL_AT_URL: "off", NEXT_PUBLIC_VIGICRUES_URL: "off" });
    expect([cut.hydroCh.enabled, cut.hydroAt.enabled, cut.vigicrues.enabled]).toEqual([false, false, false]);
  });
  it("relaie le bulletin d'avalanche du SLF, qu'on peut couper", () => {
    expect(createProviders({}).avalanche).toEqual({ enabled: true, url: "https://aws.slf.ch/api/bulletin/caaml/v5/fr/geojson" });
    expect(createProviders({ NEXT_PUBLIC_SLF_BULLETIN_URL: "off" }).avalanche.enabled).toBe(false);
  });
  it("relaie les bulletins d'AINEVA et du Val d'Aran, qu'on peut couper", () => {
    expect(createProviders({}).aineva).toEqual({ enabled: true, url: "https://bollettini.aineva.it/albina_files/latest" });
    expect(createProviders({}).aran).toEqual({ enabled: true, url: "https://static.lauegi.report/albina_files/latest/ES-CT-L_fr_CAAMLv6.json" });
    expect(createProviders({ NEXT_PUBLIC_AINEVA_BULLETIN_URL: "off" }).aineva.enabled).toBe(false);
    expect(createProviders({ NEXT_PUBLIC_ARAN_BULLETIN_URL: "off" }).aran.enabled).toBe(false);
  });

  it("relaie le bulletin d'avalanche de l'Euregio, qu'on peut couper", () => {
    expect(createProviders({}).euregio).toEqual({ enabled: true, url: "https://static.avalanche.report/bulletins/latest/EUREGIO_fr_CAAMLv6.json" });
    expect(createProviders({ NEXT_PUBLIC_EUREGIO_BULLETIN_URL: "off" }).euregio.enabled).toBe(false);
  });
  it("permet de couper l'IGN ou le relief, ou de changer de fournisseur", () => {
    const p = createProviders({ NEXT_PUBLIC_IGN_ENABLED: "false", NEXT_PUBLIC_TERRAIN_TILES: "off", NEXT_PUBLIC_OPENFREEMAP_URL: "https://tuiles.exemple.test/" });
    expect(p.ign.enabled).toBe(false);
    expect(p.terrain.enabled).toBe(false);
    expect(p.vector.tilejson).toBe("https://tuiles.exemple.test/planet");
  });
});

describe("refuges.info", () => {
  it("est branché par défaut et se coupe avec « off »", () => {
    expect(createProviders({}).refuges).toEqual({ enabled: true, url: "https://www.refuges.info" });
    expect(createProviders({ NEXT_PUBLIC_REFUGES_URL: "off" }).refuges.enabled).toBe(false);
  });
});

describe("EUMETView (nuages satellite)", () => {
  it("est branché par défaut, coupable avec « off » et remplaçable", () => {
    expect(createProviders({}).eumetview).toEqual({ enabled: true, url: "https://view.eumetsat.int/geoserver/wms" });
    expect(createProviders({ NEXT_PUBLIC_EUMETVIEW_WMS_URL: "off" }).eumetview.enabled).toBe(false);
    expect(createProviders({ NEXT_PUBLIC_EUMETVIEW_WMS_URL: "https://wms.exemple.test/" }).eumetview).toEqual({ enabled: true, url: "https://wms.exemple.test" });
  });
  it("désactive la couche si l'adresse n'est pas en https, ou porte un « ? » ou un « # »", () => {
    for (const url of ["http://wms.exemple.test/wms", "ftp://wms.exemple.test", "wms.exemple.test/wms", "https://wms.exemple.test/wms?key=1", "https://wms.exemple.test/wms#x", "n'importe quoi"]) {
      expect(createProviders({ NEXT_PUBLIC_EUMETVIEW_WMS_URL: url }).eumetview.enabled, url).toBe(false);
    }
  });
});

describe("couches météo animées", () => {
  it("demande au WMS du DWD par défaut, coupable ou remplaçable", () => {
    expect(createProviders({}).dwdWms).toEqual({ enabled: true, url: "https://maps.dwd.de/geoserver/dwd/wms" });
    expect(createProviders({ NEXT_PUBLIC_DWD_WMS_URL: "off" }).dwdWms.enabled).toBe(false);
    expect(createProviders({ NEXT_PUBLIC_DWD_WMS_URL: "https://wms.exemple.test/" }).dwdWms).toEqual({ enabled: true, url: "https://wms.exemple.test" });
  });
  it("lit le radar de RainViewer par défaut, coupable ou remplaçable", () => {
    expect(createProviders({}).rainviewer).toEqual({ enabled: true, url: "https://api.rainviewer.com/public/weather-maps.json" });
    expect(createProviders({ NEXT_PUBLIC_RAINVIEWER_URL: "off" }).rainviewer.enabled).toBe(false);
  });
});

describe("comptes d'utilisateur", () => {
  it("reste éteint par défaut", () => {
    expect(createProviders({}).accounts.enabled).toBe(false);
  });
  it("reste éteint si le drapeau est à « true » sans URL ou sans clé, et ne laisse rien sortir", () => {
    expect(createProviders({ NEXT_PUBLIC_ACCOUNTS_ENABLED: "true" }).accounts).toEqual({ enabled: false, url: "", publicKey: "" });
    expect(createProviders({ NEXT_PUBLIC_ACCOUNTS_ENABLED: "true", NEXT_PUBLIC_SUPABASE_URL: "https://x.supabase.co" }).accounts).toEqual({ enabled: false, url: "", publicKey: "" });
    expect(createProviders({ NEXT_PUBLIC_ACCOUNTS_ENABLED: "true", NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: "cle" }).accounts).toEqual({ enabled: false, url: "", publicKey: "" });
  });
  it("reste éteint et sans URL ni clé même si les deux sont posées sans le drapeau", () => {
    expect(createProviders({ NEXT_PUBLIC_SUPABASE_URL: "https://x.supabase.co", NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: "cle" }).accounts).toEqual({ enabled: false, url: "", publicKey: "" });
  });
  it("s'allume seulement avec les trois valeurs", () => {
    const p = createProviders({ NEXT_PUBLIC_ACCOUNTS_ENABLED: "true", NEXT_PUBLIC_SUPABASE_URL: "https://x.supabase.co", NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: "cle" });
    expect(p.accounts).toEqual({ enabled: true, url: "https://x.supabase.co", publicKey: "cle" });
  });
});

describe("itinéraires en ligne", () => {
  it("passent par camptocamp et Overpass, chacun coupable ou remplaçable", () => {
    expect(createProviders({}).routes).toEqual({
      ch: { enabled: true, url: "https://api3.geo.admin.ch/rest/services" },
      c2c: { enabled: true, url: "https://api.camptocamp.org" },
      paca: { enabled: true, url: "https://www.datasud.fr/geoserver/parcs-naturels-regionaux-de-provence-alpes-cote-dazur/ows" },
      hg: { enabled: true, url: "https://data.haute-garonne.fr/api/explore/v2.1/catalog/datasets/itineraires-promenades-randonnees-haute-garonne" },
      nav: { enabled: true, url: "/data/sentiers-officiels/navarre-gr11.json" },
      osm: {
        enabled: true,
        url: "https://ovp.dresel.systems/api/interpreter",
        fallbacks: ["https://overpass.private.coffee/api/interpreter", "https://overpass-api.de/api/interpreter"],
      },
    });
    const p = createProviders({ NEXT_PUBLIC_C2C_URL: "off", NEXT_PUBLIC_OVERPASS_URL: "https://overpass.exemple.test/api/" });
    expect(p.routes.c2c.enabled).toBe(false);
    expect(p.routes.osm).toEqual({ enabled: true, url: "https://overpass.exemple.test/api", fallbacks: [] });
    const list = createProviders({ NEXT_PUBLIC_OVERPASS_URL: "https://a.exemple.test/api, https://b.exemple.test/api/" });
    expect(list.routes.osm).toEqual({ enabled: true, url: "https://a.exemple.test/api", fallbacks: ["https://b.exemple.test/api"] });
  });
});

describe("catalogue Refuges & Abris", () => {
  it("allumé par défaut, coupé par sa variable", () => {
    expect(createProviders({}).catalogue).toEqual({ enabled: true, languages: [] });
    expect(createProviders({ NEXT_PUBLIC_CATALOGUE_ENABLED: "false" }).catalogue).toEqual({ enabled: false, languages: [] });
  });
});

describe("NASA GIBS (neige vue du satellite)", () => {
  it("est branché par défaut, se coupe avec « off », et n'accepte qu'une adresse https", () => {
    expect(createProviders({}).gibs).toEqual({ enabled: true, url: "https://gibs.earthdata.nasa.gov/wmts/epsg3857/best" });
    expect(createProviders({ NEXT_PUBLIC_GIBS_WMTS_URL: "off" }).gibs.enabled).toBe(false);
    expect(createProviders({ NEXT_PUBLIC_GIBS_WMTS_URL: "http://tuiles.exemple.test" }).gibs.enabled).toBe(false);
  });
});

describe("réseau gardiens", () => {
  const accounts = { NEXT_PUBLIC_ACCOUNTS_ENABLED: "true", NEXT_PUBLIC_SUPABASE_URL: "https://x.supabase.co", NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: "cle" };
  it("éteint les avis partagés sans drapeau, sans comptes ou sans catalogue", () => {
    const accounts = { NEXT_PUBLIC_ACCOUNTS_ENABLED: "true", NEXT_PUBLIC_SUPABASE_URL: "https://x.supabase.co", NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: "k" };
    expect(createProviders({ ...accounts }).reviews.enabled).toBe(false);
    expect(createProviders({ NEXT_PUBLIC_REFUGES_AVIS: "true" }).reviews.enabled).toBe(false);
    expect(createProviders({ ...accounts, NEXT_PUBLIC_REFUGES_AVIS: "true", NEXT_PUBLIC_CATALOGUE_ENABLED: "false" }).reviews.enabled).toBe(false);
    expect(createProviders({ ...accounts, NEXT_PUBLIC_REFUGES_AVIS: "true" }).reviews).toEqual({ enabled: true });
  });

  it("éteint par défaut, allumé seulement avec son drapeau, les comptes et le catalogue", () => {
    expect(createProviders({}).guardians.enabled).toBe(false);
    expect(createProviders(accounts).guardians.enabled).toBe(false);
    expect(createProviders({ NEXT_PUBLIC_REFUGES_GARDIENS: "true" }).guardians.enabled).toBe(false);
    expect(createProviders({ ...accounts, NEXT_PUBLIC_REFUGES_GARDIENS: "true", NEXT_PUBLIC_CATALOGUE_ENABLED: "false" }).guardians.enabled).toBe(false);
    expect(createProviders({ ...accounts, NEXT_PUBLIC_REFUGES_GARDIENS: "true" }).guardians).toEqual({ enabled: true });
  });
});
