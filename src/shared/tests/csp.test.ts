import { describe, expect, it } from "vitest";
import { contentSecurityPolicy } from "@/shared/securite/csp";
import { createProviders } from "@/shared/providers";

const directives = (policy: string) =>
  Object.fromEntries(policy.split(";").map((part) => part.trim()).filter(Boolean).map((part) => {
    const [name, ...values] = part.split(/\s+/);
    return [name, values];
  }));

describe("politique de sécurité du contenu (CSP)", () => {
  const providers = createProviders({});
  const policy = directives(contentSecurityPolicy(providers, { dev: false }));

  it("n'autorise par défaut que le site lui-même, ni objet, ni cadre, ni base étrangère", () => {
    expect(policy["default-src"]).toEqual(["'self'"]);
    expect(policy["object-src"]).toEqual(["'none'"]);
    expect(policy["frame-ancestors"]).toEqual(["'none'"]);
    expect(policy["base-uri"]).toEqual(["'self'"]);
    expect(policy["form-action"]).toEqual(["'self'"]);
  });

  it("n'ouvre data.geo.admin.ch qu'au dossier des stations de MétéoSuisse", () => {
    expect(policy["connect-src"]).toContain("https://data.geo.admin.ch/ch.meteoschweiz.ogd-smn/");
    expect(policy["connect-src"]).not.toContain("https://data.geo.admin.ch");
    expect(policy["img-src"].join(" ")).not.toContain("data.geo.admin.ch");
    const off = directives(contentSecurityPolicy(createProviders({ NEXT_PUBLIC_METEOSWISS_SMN_URL: "off" }), { dev: false }));
    expect(off["connect-src"].join(" ")).not.toContain("data.geo.admin.ch");
  });

  it("ouvre les départs suisses aux demandes, et les ferme quand la source est coupée", () => {
    expect(policy["connect-src"]).toContain("https://transport.opendata.ch");
    const off = directives(contentSecurityPolicy(createProviders({ NEXT_PUBLIC_TRANSPORT_CH_URL: "off" }), { dev: false }));
    expect(off["connect-src"]).not.toContain("https://transport.opendata.ch");
  });

  it("n'autorise eval qu'en développement", () => {
    expect(policy["script-src"]).not.toContain("'unsafe-eval'");
    expect(directives(contentSecurityPolicy(providers, { dev: true }))["script-src"]).toContain("'unsafe-eval'");
  });

  it("laisse partir les demandes vers chaque fournisseur branché, et vers aucun autre", () => {
    const connect = policy["connect-src"];
    for (const origin of [
      "https://tiles.openfreemap.org", "https://tiles.mapterhorn.com", "https://data.geopf.fr", "https://photon.komoot.io",
      "https://api.open-meteo.com", "https://www.refuges.info",
      "https://maps.dwd.de", "https://api.rainviewer.com", "https://tilecache.rainviewer.com",
    ]) expect(connect, origin).toContain(origin);
    // camptocamp, Overpass, le SLF, Météo-France et Windy passent par le serveur : le navigateur ne les appelle jamais.
    for (const relayed of ["https://api.camptocamp.org", "https://overpass-api.de", "https://aws.slf.ch", "https://public-api.meteofrance.fr", "https://api.windy.com"]) {
      expect(connect.join(" "), relayed).not.toContain(relayed);
    }
    expect(connect).not.toContain("https:");
    expect(connect).not.toContain("*");
  });

  it("un fournisseur coupé n'apparaît plus, une adresse changée suit", () => {
    const changed = directives(contentSecurityPolicy(createProviders({ NEXT_PUBLIC_OVERPASS_URL: "off", NEXT_PUBLIC_OPEN_METEO_URL: "https://meteo.exemple.test/v1" }), { dev: false }));
    expect(changed["connect-src"]).toContain("https://meteo.exemple.test");
  });

  it("ouvre les deux services de zones protégées à la seule demande, et les ferme avec « off »", () => {
    for (const origin of ["https://api3.geo.admin.ch", "https://apicarto.ign.fr"]) expect(policy["connect-src"]).toContain(origin);
    const off = directives(contentSecurityPolicy(createProviders({ NEXT_PUBLIC_SWISS_ROUTES_URL: "off", NEXT_PUBLIC_SWISS_ZONES_URL: "off", NEXT_PUBLIC_APICARTO_URL: "off" }), { dev: false }));
    for (const origin of ["https://api3.geo.admin.ch", "https://apicarto.ign.fr"]) expect(off["connect-src"]).not.toContain(origin);
  });

  it("ouvre les couches ajoutées des zones, jamais le service du Vorarlberg, relayé par le serveur", () => {
    for (const origin of ["https://data.geopf.fr", "https://geoservices1.civis.bz.it"]) expect(policy["connect-src"]).toContain(origin);
    expect(policy["connect-src"]).not.toContain("https://vogis.cnv.at");
    const off = directives(contentSecurityPolicy(createProviders({ NEXT_PUBLIC_BOLZANO_ZONES_URL: "off" }), { dev: false }));
    expect(off["connect-src"]).not.toContain("https://geoservices1.civis.bz.it");
  });

  it("ouvre l'hôte des ensembles d'Open-Meteo à connect-src seulement, et le ferme avec « off »", () => {
    expect(policy["connect-src"]).toContain("https://ensemble-api.open-meteo.com");
    const off = directives(contentSecurityPolicy(createProviders({ NEXT_PUBLIC_OPEN_METEO_ENSEMBLE_URL: "off" }), { dev: false }));
    expect(off["connect-src"].join(" ")).not.toContain("ensemble-api.open-meteo.com");
  });

  it("coupe l'hôte des tuiles du radar avec RainViewer", () => {
    const off = directives(contentSecurityPolicy(createProviders({ NEXT_PUBLIC_RAINVIEWER_URL: "off" }), { dev: false }));
    expect(off["connect-src"]).not.toContain("https://tilecache.rainviewer.com");
    expect(off["connect-src"]).not.toContain("https://api.rainviewer.com");
  });

  it("ouvre l'hôte d'EUMETView à connect-src seulement, et le ferme avec « off »", () => {
    expect(policy["connect-src"]).toContain("https://view.eumetsat.int");
    expect(policy["img-src"]).not.toContain("https://view.eumetsat.int");
    const off = directives(contentSecurityPolicy(createProviders({ NEXT_PUBLIC_EUMETVIEW_WMS_URL: "off" }), { dev: false }));
    for (const name of ["connect-src", "img-src"]) expect(off[name]).not.toContain("https://view.eumetsat.int");
  });

  it("ouvre NASA GIBS à connect-src et img-src, et le ferme avec « off »", () => {
    for (const name of ["connect-src", "img-src"]) expect(policy[name]).toContain("https://gibs.earthdata.nasa.gov");
    const off = directives(contentSecurityPolicy(createProviders({ NEXT_PUBLIC_GIBS_WMTS_URL: "off" }), { dev: false }));
    for (const name of ["connect-src", "img-src"]) expect(off[name]).not.toContain("https://gibs.earthdata.nasa.gov");
  });

  it("accepte les images des webcams de Windy, et les cartes dessinées par la page", () => {
    expect(policy["img-src"]).toEqual(expect.arrayContaining(["'self'", "data:", "blob:", "https://imgproxy.windy.com"]));
    expect(policy["worker-src"]).toEqual(expect.arrayContaining(["'self'", "blob:"]));
  });

  it("n'ouvre à Supabase que connect-src, jamais img-src, et seulement si les comptes sont allumés", () => {
    expect(policy["connect-src"]).not.toContain("http://127.0.0.1:54321");
    expect(policy["img-src"]).not.toContain("http://127.0.0.1:54321");
    const allumes = createProviders({ NEXT_PUBLIC_ACCOUNTS_ENABLED: "true", NEXT_PUBLIC_SUPABASE_URL: "http://127.0.0.1:54321", NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: "cle" });
    const avec = directives(contentSecurityPolicy(allumes, { dev: false }));
    expect(avec["connect-src"]).toContain("http://127.0.0.1:54321");
    expect(avec["img-src"]).not.toContain("http://127.0.0.1:54321");
  });
});
