import { describe, expect, it, vi } from "vitest";
import { writeGiven } from "@/features/carnet/logique/donner";
import { checkStep, newDraft, withContent } from "@/features/preparation-sorties/logique/parcours/draft";
import type { PrepPlace } from "@/features/preparation-sorties/logique/parcours/prep";
import { prepStates } from "@/features/preparation-sorties/logique/parcours/states";
import { HUTS_MAX, isKept, keepHut, readHuts, removeHut, type KeptHut } from "@/features/preparation-sorties/logique/sortie/huts";
import { describeHut, hutLink, hutSources } from "@/features/preparation-sorties/logique/sortie/huts-texte";
import { catalogueHut } from "@/features/preparation-sorties/logique/sortie/huts-catalogue";
import type { Claim } from "@/features/refuges/logique/catalogue/claims";
import type { Structure } from "@/features/refuges/logique/catalogue/structure";
import { mergeOutings } from "@/features/preparation-sorties/logique/sortie/merge";
import { readSavedOuting, type SavedOuting } from "@/features/preparation-sorties/logique/sortie/saved";

const catalogue = vi.hoisted(() => ({ enabled: true }));
vi.mock("@/shared/providers", async (original) => {
  const { providers } = await original<typeof import("@/shared/providers")>();
  return { providers: { ...providers, catalogue: Object.assign(catalogue, { languages: [] }) } };
});

const hut = { id: 7, name: "Refuge <fictif>", kind: "refuge gardé", altitude: 2450, places: 40, state: null, link: "https://www.refuges.info/point/7/refuge/refuge-fictif/", lng: 6.3, lat: 45 };

describe("refuges notés dans la sortie", () => {
  it("note un refuge avec le jour de la copie, sans coordonnées ni texte des contributeurs", () => {
    const list = keepHut([], hut, "2030-07-01");
    expect(list).toEqual([{ id: 7, name: "Refuge <fictif>", kind: "refuge gardé", altitude: 2450, places: 40, state: null, link: hut.link, keptOn: "2030-07-01" }]);
  });
  it("rend la même liste quand le refuge est déjà noté ou que la liste est pleine", () => {
    const list = keepHut([], hut, "2030-07-01");
    expect(keepHut(list, hut, "2030-07-02")).toBe(list);
    const full: KeptHut[] = Array.from({ length: HUTS_MAX }, (_, i) => ({ ...list[0], id: 100 + i }) as KeptHut);
    expect(keepHut(full, hut, "2030-07-01")).toBe(full);
  });
  it("retire un refuge, et rend la même liste s'il n'y est pas", () => {
    const list = keepHut([], hut, "2030-07-01");
    expect(removeHut(list, 7)).toEqual([]);
    expect(removeHut(list, 8)).toBe(list);
  });
  it("relit ce qui vient du stockage : l'abîmé est écarté, rien n'est corrigé en silence", () => {
    const ok = keepHut([], hut, "2030-07-01")[0];
    expect(readHuts([ok, { id: "x" }, null, { ...ok, id: 7 }, { ...ok, id: 8, altitude: "haut", places: -3, link: "https://autre.exemple/" }])).toEqual([
      ok,
      { ...ok, id: 8, altitude: null, places: null, link: null },
    ]);
    expect(readHuts("nope")).toEqual([]);
  });
  it("décrit un refuge sans rien affirmer de son ouverture", () => {
    const plain = (text: string) => text.replace(/[\u00a0\u202f]/g, " ");
    expect(plain(describeHut(keepHut([], hut, "2030-07-01")[0]))).toBe("refuge gardé · 2 450 m · 40 places indiquées · État inconnu : ni ouvert ni fermé");
    expect(describeHut(keepHut([], { ...hut, altitude: null, places: 0, state: "Fermée" }, "2030-07-01")[0])).toBe(
      "refuge gardé · altitude inconnue · 0 place indiquée, à vérifier · État indiqué : Fermée",
    );
  });
});

const vanoise: PrepPlace = { kind: "massif", name: "Vanoise", where: "France", lat: 45.38, lng: 6.83, zoom: 10.8, source: "alpisafe", url: null };
const draft = newDraft(vanoise, new Date("2030-06-30T10:00:00Z"), "s1");
const noting = (from: SavedOuting, ...ids: number[]): SavedOuting => ({ ...from, huts: ids.reduce((list, id) => keepHut(list, { ...hut, id }, "2030-07-01"), from.huts) });
const ids = (outing: SavedOuting) => outing.huts.map((kept) => kept.id);
const merge = (mine: SavedOuting, stored: SavedOuting, from: SavedOuting = draft) => mergeOutings(from, mine, stored, "2030-07-02T10:00:00.000Z");

describe("refuges notés : deux écrans sur la même sortie", () => {
  it("garde les ajouts de chaque côté", () => {
    expect(ids(merge(noting(draft, 2), noting(draft, 1)))).toEqual([1, 2]);
  });
  it("laisse faite une suppression, d'un côté comme de l'autre", () => {
    const from = noting(draft, 1, 2);
    const removed = { ...from, huts: removeHut(from.huts, 1) };
    expect(ids(merge(removed, noting(from, 3), from))).toEqual([2, 3]);
    expect(ids(merge(noting(from, 3), removed, from))).toEqual([2, 3]);
  });
  it("n'en garde pas plus de 20", () => {
    const eleven = (start: number) => noting(draft, ...Array.from({ length: 11 }, (_, i) => start + i));
    expect(merge(eleven(100), eleven(200)).huts).toHaveLength(HUTS_MAX);
  });
});

describe("refuges notés : le reste de la sortie", () => {
  it("se relisent après enregistrement", () => {
    const outing = noting(draft, 7);
    expect(readSavedOuting(JSON.parse(JSON.stringify(outing)))!.huts).toEqual(outing.huts);
  });
  it("ne retirent pas la coche « J'ai vérifié » et ne changent pas la base", () => {
    const checked = checkStep(withContent(draft, "organisation", { prep: { access: "Car du matin" } }), "organisation", 1);
    // L’autre écran a changé le titre : la fusion à trois voies a vraiment lieu.
    const noted = merge(noting(checked, 7), { ...checked, title: "Autre titre" }, checked);
    expect([noted.title, ids(noted)]).toEqual(["Autre titre", [7]]);
    expect(prepStates(noted).organisation.state).toBe("verifiee");
    expect(noted.prep!.basis).toEqual(checked.prep!.basis);
  });
  it("ne partent jamais dans la préparation donnée", () => {
    const given = writeGiven(noting(draft, 7), "neuf", new Date("2030-07-02T10:00:00Z"));
    expect(given.text).not.toContain(hut.name);
    expect(given.text).not.toContain("refuges.info");
  });
});

const claim = (value: string, part: Partial<Claim> = {}): Claim => ({
  field: "capacite", value, source: "osm", sourceDate: "2030-06-01", collectedOn: "2030-06-01", confirmedOn: "2030-06-01", author: null, level: "declare", validDays: null, ...part,
});
const reference = (source: "osm" | "refuges.info", ref: string) => ({ source, ref, url: null, sourceDate: null, collectedOn: "2030-06-01" });
const structure = (part: Partial<Structure> = {}): Structure => ({
  id: "r00000000000a", name: "Cabane fictive", otherNames: [], category: "cabane", lat: 45, lng: 6.3, altitude: 2099.6,
  countries: ["FR"], region: null, massif: null, references: [reference("osm", "node/1")], claims: [], missingSince: null, ...part,
});
const fromCatalogue = (part: Partial<Structure> = {}) => catalogueHut(structure(part), "2030-07-01");
const plain = (text: string) => text.replace(/[\u00a0\u202f]/g, " ");

describe("lieux du catalogue notés dans la sortie", () => {
  it("recopie le nom, la nature, l'altitude, la capacité et le numéro refuges.info, jamais un état ni un lien", () => {
    const list = keepHut([], fromCatalogue({ claims: [claim("12")], references: [reference("osm", "node/1"), reference("refuges.info", "502")] }), "2030-07-01");
    expect(list).toEqual([{ id: "r00000000000a", name: "Cabane fictive", kind: "Cabane", altitude: 2100, places: 12, state: null, link: null, refugesInfo: 502, keptOn: "2030-07-01" }]);
  });
  it("nomme un lieu sans nom d'après sa nature, et n'invente ni capacité ni numéro", () => {
    const [kept] = keepHut([], fromCatalogue({ name: null, altitude: null }), "2030-07-01");
    expect(kept).toEqual({ id: "r00000000000a", name: "Cabane sans nom", kind: "Cabane", altitude: null, places: null, state: null, link: null, keptOn: "2030-07-01" });
  });
  it.each([
    ["contradictoire", [claim("12"), claim("14", { sourceDate: "2030-05-01", confirmedOn: "2030-05-01" })]],
    ["ancienne", [claim("12", { sourceDate: "2010-01-01", confirmedOn: "2010-01-01" })]],
    ["illisible", [claim("environ 12")]],
  ])("ne recopie pas une capacité %s", (_label, claims) => {
    expect(fromCatalogue({ claims }).places).toBeNull();
  });
  it("décrit le lieu sans rien dire de son ouverture, et mène à sa fiche", () => {
    const [kept] = keepHut([], fromCatalogue({ claims: [claim("12")] }), "2030-07-01");
    expect(plain(describeHut(kept))).toBe("Cabane · 2 100 m · 12 places indiquées");
    expect(hutLink(kept)).toEqual({ href: "/fr/refuges?fiche=r00000000000a", label: "Voir la fiche (nouvel onglet)" });
    expect(hutLink(keepHut([], hut, "2030-07-01")[0])?.href).toBe(hut.link);
  });
  it("catalogue coupé : un lieu du catalogue n'a plus de lien, la page répondrait 404", () => {
    const [kept] = keepHut([], fromCatalogue(), "2030-07-01");
    catalogue.enabled = false;
    try {
      expect(hutLink(kept)).toBeNull();
      expect(hutLink(keepHut([], hut, "2030-07-01")[0])?.href).toBe(hut.link);
    } finally {
      catalogue.enabled = true;
    }
  });
  it("tient un lieu pour déjà noté sous son identifiant ou son numéro refuges.info, dans les deux sens", () => {
    const place = fromCatalogue({ references: [reference("refuges.info", "7")] });
    const fromRefuges = keepHut([], hut, "2030-07-01");
    expect(isKept(fromRefuges, place)).toBe(true);
    expect(keepHut(fromRefuges, place, "2030-07-01")).toBe(fromRefuges);
    const fromPlace = keepHut([], place, "2030-07-01");
    expect(isKept(fromPlace, hut)).toBe(true);
    expect(keepHut(fromPlace, hut, "2030-07-01")).toBe(fromPlace);
    expect(keepHut(fromPlace, place, "2030-07-02")).toBe(fromPlace);
    expect(isKept(fromPlace, { ...hut, id: 8 })).toBe(false);
    expect(isKept(fromRefuges, fromCatalogue())).toBe(false);
  });
  it("compte les deux formes dans la même limite et retire par identifiant", () => {
    const full: KeptHut[] = Array.from({ length: HUTS_MAX }, (_, i) => keepHut([], { ...hut, id: 100 + i }, "2030-07-01")[0]);
    expect(keepHut(full, fromCatalogue(), "2030-07-01")).toBe(full);
    const both = keepHut(keepHut([], hut, "2030-07-01"), fromCatalogue(), "2030-07-01");
    expect(removeHut(both, "r00000000000a").map((kept) => kept.id)).toEqual([7]);
  });
  it("relit une entrée du catalogue sans aucun état ni lien venus du fichier, et écarte un autre identifiant", () => {
    const ok = keepHut([], fromCatalogue({ references: [reference("refuges.info", "502")] }), "2030-07-01")[0];
    const forged = { ...ok, state: "Ouvert", link: "https://www.refuges.info/point/9/" };
    expect(readHuts([forged, ok])).toEqual([ok]);
    expect(readHuts([{ ...ok, id: "r00000000000A" }, { ...ok, id: "../compte" }, { ...ok, id: "x" }])).toEqual([]);
    const [unnumbered] = readHuts([{ ...ok, refugesInfo: "502" }]);
    expect(unnumbered).not.toHaveProperty("refugesInfo");
  });
  it("relit une ancienne entrée à l'identique", () => {
    const old = [{ id: 7, name: "Refuge <fictif>", kind: "refuge gardé", altitude: 2450, places: 40, state: "Fermée", link: hut.link, keptOn: "2030-07-01" }];
    expect(JSON.stringify(readHuts(old))).toBe(JSON.stringify(old));
  });
  it("dit quelles sources sont dans la liste, et elles seules", () => {
    const fromRefuges = keepHut([], hut, "2030-07-01");
    const fromPlace = keepHut([], fromCatalogue(), "2030-07-01");
    expect(hutSources(fromRefuges)).toEqual({ refuges: true, catalogue: false });
    expect(hutSources(fromPlace)).toEqual({ refuges: false, catalogue: true });
    expect(hutSources([...fromRefuges, ...fromPlace])).toEqual({ refuges: true, catalogue: true });
  });
  it("garde les deux lignes quand deux écrans notent le même lieu chacun par une source", () => {
    const place = fromCatalogue({ references: [reference("refuges.info", "7")] });
    const merged = merge({ ...draft, huts: keepHut([], place, "2030-07-01") }, noting(draft, 7));
    expect(ids(merged)).toEqual([7, "r00000000000a"]);
    expect(readSavedOuting(JSON.parse(JSON.stringify(merged)))!.huts).toEqual(merged.huts);
  });
});
