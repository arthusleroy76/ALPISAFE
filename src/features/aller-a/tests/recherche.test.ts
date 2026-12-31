import { describe, expect, it } from "vitest";
import { destinations, outingDestinations } from "@/features/aller-a/logique/destinations";
import { fold, search } from "@/features/aller-a/logique/search";

const ON = { weather: true, catalogue: true, refuges: true, accounts: true, conditions: true, webcams: true, maps: true };
const OFF = { weather: false, catalogue: false, refuges: false, accounts: false, conditions: false, webcams: false, maps: false };
const all = destinations(ON);
const hrefs = (query: string, list = all) => search(list, query).flatMap((group) => group.items.map((item) => item.href));
const first = (query: string) => hrefs(query)[0];

describe("recherche « Aller à »", () => {
  it("ignore les accents, la casse et l'apostrophe", () => {
    expect(first("meteo")).toBe("/fr/meteo");
    expect(first("ÉCRINS")).toBe("/fr/massifs/ecrins");
    expect(first("bulletin d'avalanche")).toBe("/fr/meteo/avalanche");
  });

  it("trouve par début de mot avant de trouver par inclusion", () => {
    expect(first("ava")).toBe("/fr/meteo/avalanche");
    // « blanc » est un début de mot du Mont-Blanc ; « lanc » n'est qu'un morceau de ce mot.
    expect(hrefs("blanc")).toContain("/fr/massifs/mont-blanc");
    expect(hrefs("lanc")).toContain("/fr/massifs/mont-blanc");
    const titles = [
      { group: "pages" as const, href: "/dedans", title: "Glaciers", words: [] },
      { group: "pages" as const, href: "/debut", title: "Ciel", words: [] },
    ];
    expect(hrefs("ci", titles)).toEqual(["/debut"]);
    expect(hrefs("cie", titles)).toEqual(["/debut", "/dedans"]);
  });

  it("fait passer le titre avant le mot associé", () => {
    const both = [
      { group: "pages" as const, href: "/associe", title: "Météo", words: ["neige"] },
      { group: "pages" as const, href: "/titre", title: "Neige au sol", words: [] },
    ];
    expect(hrefs("neige", both)).toEqual(["/titre", "/associe"]);
  });

  it("lit les lettres liées comme deux lettres", () => {
    expect(fold("Œil, cœur, Æ")).toBe("oeil coeur ae");
  });

  it("exige chaque mot tapé", () => {
    expect(hrefs("hors ligne")[0]).toBe("/fr/hors-ligne");
    expect(hrefs("ecrins zzz")).toEqual([]);
  });

  it("comprend les mots du pratiquant", () => {
    expect(first("BERA")).toBe("/fr/meteo/avalanche");
    expect(hrefs("neige")).toContain("/fr/meteo");
    expect(first("hauteur de neige")).toBe("/fr/meteo");
    expect(first("enneigement")).toBe("/fr/meteo");
    expect(hrefs("gpx")).toContain("/fr/outils/gpx");
    expect(hrefs("profil")).toContain("/fr/outils/gpx");
    expect(hrefs("profil")).toContain("/fr/preparer");
    expect(hrefs("dénivelé")).toContain("/fr/outils/gpx");
    expect(hrefs("dénivelé")).toContain("/fr/preparer");
    expect(hrefs("refuge")).toContain("/fr/refuges");
    expect(hrefs("débit")).toContain("/fr/outils/debits-et-glace");
    // Les webcams ont leur page dans Météo.
    expect(hrefs("webcam")).toEqual(["/fr/meteo/webcams"]);
    expect(hrefs("caméra")).toEqual(["/fr/meteo/webcams"]);
    expect(hrefs("webcam", destinations({ ...ON, webcams: false }))).toEqual([]);
    expect(hrefs("webcam", destinations({ ...ON, weather: false }))).toEqual([]);
  });

  it.each(["itinéraire", "itinéraires", "ski", "ski de rando", "raquette", "raquettes", "pentes", "pente"])("« %s » mène à la préparation, qui cherche les itinéraires", (query) => {
    expect(hrefs(query)).toEqual(["/fr/preparer"]);
  });

  it.each(["radar", "satellite"])("« %s » mène aux cartes météo", (query) => {
    expect(hrefs(query)).toEqual(["/fr/meteo/cartes"]);
  });

  it.each(["parking", "parkings", "transport", "bus"])("« %s » mène à la préparation, qui cherche parkings et arrêts", (query) => {
    expect(hrefs(query)).toEqual(["/fr/preparer"]);
  });

  it.each(["tracer", "dessiner"])("« %s » mène à la préparation, où se dessine un tracé", (query) => {
    expect(hrefs(query)).toEqual(["/fr/preparer"]);
  });

  it.each(["3D", "calques"])("« %s » n'a pas encore d'écran : aucun résultat", (query) => {
    expect(hrefs(query)).toEqual([]);
  });

  it.each(["sac", "matériel", "checklist", "DVA"])("« %s » mène à la préparation et à la page de l'outil", (query) => {
    expect(hrefs(query)).toEqual(expect.arrayContaining(["/fr/preparer", "/fr/outils/sac-et-checklist"]));
  });

  it("ne propose jamais l'ancienne carte", () => {
    for (const enabled of [ON, OFF]) expect(destinations(enabled).filter((item) => item.href.startsWith("/fr/carte/outils"))).toEqual([]);
  });

  it("mène au carnet d'observations sans prendre la place du bulletin ni des sorties", () => {
    expect(first("observation")).toBe("/fr/observation");
    expect(hrefs("woum")).toEqual(["/fr/observation"]);
    expect(hrefs("fissure")).toEqual(["/fr/observation"]);
    expect(first("avalanche")).toBe("/fr/meteo/avalanche");
    expect(first("neige")).toBe("/fr/meteo");
    expect(hrefs("carnet")).toEqual(expect.arrayContaining(["/fr/observation", "/fr/sorties"]));
    expect(hrefs("observation", destinations(OFF))).toEqual(["/fr/observation"]);
  });

  it("garde l'ordre des groupes : pages, outils, massifs, sorties", () => {
    const list = [...outingDestinations([{ id: "a b", title: "Refuge des Écrins", prep: null }]), ...all];
    expect(search(list, "ecrins").map((group) => group.id)).toEqual(["massifs", "sorties"]);
    expect(search(list, "refuge").map((group) => group.id)).toEqual(["pages", "outils", "sorties"]);
  });

  it("reprend une sortie à l'étape où elle en était", () => {
    expect(outingDestinations([{ id: "a b", title: "Sans préparation" }])[0].href).toBe("/fr/preparer?sortie=a%20b");
    expect(outingDestinations([{ id: "x", title: "Avec", prep: { step: "conditions" } }])[0].href).toBe("/fr/preparer/conditions?sortie=x");
  });

  it("ouvre la relecture d’une sortie faite", () => {
    expect(outingDestinations([{ id: "x", title: "Faite", status: "faite", prep: { step: "conditions" } }])[0].href).toBe("/fr/preparer/relire?sortie=x");
  });

  it.each([
    ["weather", ["/fr/meteo", "/fr/meteo/avalanche", "/fr/meteo/retours", "/fr/meteo/cartes", "/fr/meteo/webcams", "/fr/outils/meteo-montagne"]],
    ["maps", ["/fr/meteo/cartes"]],
    ["webcams", ["/fr/meteo/webcams"]],
    ["catalogue", ["/fr/refuges"]],
    ["refuges", ["/fr/outils/refuges"]],
    ["accounts", ["/fr/suivi", "/fr/compte"]],
    ["conditions", ["/fr/outils/debits-et-glace"]],
  ] as const)("ne retire que ses destinations quand « %s » est coupé", (provider, gone) => {
    const off = destinations({ ...ON, [provider]: false }).map((item) => item.href);
    expect(all.map((item) => item.href).filter((href) => !off.includes(href)).sort()).toEqual([...gone].sort());
  });

  it("sans texte, propose les destinations principales", () => {
    const groups = search(all, "  ");
    expect(groups.map((group) => group.id)).toEqual(["pages"]);
    expect(groups[0].items.map((item) => item.href)).toEqual(["/fr/carte", "/fr/preparer", "/fr/meteo", "/fr/meteo/avalanche", "/fr/refuges", "/fr/sorties", "/fr/outils"]);
  });

  it("oublie les destinations éteintes", () => {
    const off = destinations(OFF).map((item) => item.href);
    for (const gone of ["/fr/meteo", "/fr/meteo/avalanche", "/fr/meteo/retours", "/fr/meteo/cartes", "/fr/meteo/webcams", "/fr/refuges", "/fr/outils/refuges", "/fr/outils/meteo-montagne", "/fr/outils/debits-et-glace", "/fr/compte", "/fr/suivi"]) expect(off).not.toContain(gone);
    expect(off).toContain("/fr/outils/gpx");
    expect(off).toContain("/fr/massifs/ecrins");
  });

  it("n'a pas deux destinations à la même adresse", () => {
    const list = all.map((item) => item.href);
    expect(new Set(list).size).toBe(list.length);
  });

  it("mène à des pages qui existent", async () => {
    const { existsSync } = await import("node:fs");
    for (const { href, group } of all) {
      const path = href.split("?")[0].replace("/fr", "");
      const route = group === "massifs" ? "/massifs/[slug]" : path;
      expect(existsSync(`src/app/[lang]${route}/page.tsx`), href).toBe(true);
    }
  });
});
