import { describe, expect, it } from "vitest";
import { buildCatalogue, type CellResponse } from "@/features/refuges/logique/catalogue/build";
import { movedAddresses } from "@/features/refuges/logique/catalogue/registry";
import type { Structure } from "@/features/refuges/logique/catalogue/structure";
import { structure } from "./fixtures-catalogue";

const TODAY = "2026-12-25";
const hut = (id: number, lat: number, lon: number, name: string) => ({ type: "node", id, lat, lon, tags: { tourism: "alpine_hut", name } as Record<string, string> });

function response(country: string, ...huts: ReturnType<typeof hut>[]) {
  return {
    osm3s: { timestamp_osm_base: "2026-12-23T00:00:00Z" },
    elements: [...huts, { type: "area", id: 1, tags: { "ISO3166-1": country } }, ...huts.map(({ type, id }) => ({ type, id }))],
  };
}
const cell = (key: string, ...parts: unknown[]): CellResponse => ({ cell: key, parts: parts.map((data) => ({ collectedOn: TODAY, data })) });
const build = (read: CellResponse[], unread: string[] = [], previous: Structure[] = []) => buildCatalogue({ read, unread, previous, contours: [], today: TODAY });

describe("assemblage du catalogue", () => {
  const border = hut(1, 45.9, 6.99999, "Refuge du Col");
  const first = build([cell("N45E006", response("FR", border)), cell("N45E007", response("IT", border, hut(2, 45.2, 7.2, "Rifugio B")))]);

  it("un refuge lu des deux côtés d'une frontière : un seul enregistrement, les deux pays", () => {
    const col = first.structures.filter((s) => s.name === "Refuge du Col");
    expect(col).toHaveLength(1);
    expect(col[0].countries).toEqual(["FR", "IT"]);
  });

  it("nature refuge : ni cuisine, ni nuitée gratuite, ni « pas fermé à clé », même venus d'un doublon", () => {
    const object = (id: number, tags: Record<string, string>) => ({ ...hut(id, 45.3, 6.3, "Refuge H"), tags: { name: "Refuge H", ...tags } });
    const values = (...objects: ReturnType<typeof hut>[]) =>
      build([cell("N45E006", response("FR", ...objects))]).structures.map((s) => [s.category, s.claims.map((c) => `${c.field}=${c.value}`).sort()]);
    const free = { kitchen: "yes", fee: "no", locked: "no", beds: "20" };
    expect(values(object(1, { tourism: "alpine_hut", ...free }))).toEqual([["refuge", ["lits=20"]]]);
    expect(values(object(1, { tourism: "alpine_hut", fee: "yes", locked: "yes" }))).toEqual([["refuge", ["fermeACle=oui", "nuitee=payante"]]]);
    expect(values(object(1, { tourism: "wilderness_hut", ...free })))
      .toEqual([["cabane", ["cuisine=oui", "fermeACle=non", "lits=20", "nuitee=gratuite"]]]);
    const place = (tags: Record<string, string>) => ({ type: "node", id: 3, lat: 45.3, lon: 6.3, tags: { name: "Lieu H", ...tags } as Record<string, string> });
    const kept = { kitchen: "yes", fee: "no", locked: "no" };
    const all = ["cuisine=oui", "fermeACle=non", "nuitee=gratuite"];
    expect(values(place({ amenity: "shelter", shelter_type: "basic_hut", ...kept }))).toEqual([["abri", all]]);
    expect(values(place({ amenity: "shelter", shelter_type: "bivouac", ...kept }))).toEqual([["bivouac", all]]);
    // La cabane réunie à un refuge ne lui apporte pas ce que sa nature interdit.
    const merged = buildCatalogue({
      read: [cell("N45E006", response("FR", object(1, { tourism: "alpine_hut" }), object(2, { tourism: "wilderness_hut", ...free })))],
      unread: [], previous: [], contours: [], today: TODAY, decisions: [{ decision: "meme", garder: "node/1", autre: "node/2" }],
    });
    expect(merged.structures.map((s) => [s.category, s.claims.map((c) => c.field)])).toEqual([["refuge", ["lits"]]]);
  });

  it("capacité d'hiver plus grande que la capacité : aucun des deux nombres n'est publié, la fiche est listée", () => {
    const one = (tags: Record<string, string>) =>
      build([cell("N45E006", response("FR", { ...hut(1, 45.3, 6.3, "Refuge G"), tags: { tourism: "alpine_hut", name: "Refuge G", ...tags } }))]);
    const values = (result: ReturnType<typeof one>) => result.structures[0].claims.map((c) => `${c.field}=${c.value}`).sort();
    const over = one({ capacity: "4", "capacity:winter_room": "176", beds: "20" });
    expect(values(over)).toEqual(["lits=20"]);
    expect(over.withheld).toEqual([{ id: over.structures[0].id, name: "Refuge G", refs: ["node/1"], capacite: ["4"], capaciteHiver: ["176"] }]);
    // Une seule des deux capacités d'hiver dépasse : tout est retiré.
    const two = one({ capacity: "20", "capacity:winter_room": "12", "winter_room:capacity": "27" });
    expect(values(two)).toEqual([]);
    expect(two.withheld).toMatchObject([{ capacite: ["20"], capaciteHiver: ["12", "27"] }]);
    const equal = one({ capacity: "60", "capacity:winter_room": "60" });
    expect(values(equal)).toEqual(["capacite=60", "capaciteHiver=60"]);
    const alone = one({ "capacity:winter_room": "12" });
    expect(values(alone)).toEqual(["capaciteHiver=12"]);
    expect([...equal.withheld, ...alone.withheld]).toEqual([]);
  });

  it("la règle vient après la réunion des doublons", () => {
    const object = (id: number, tags: Record<string, string>) => ({ ...hut(id, 45.3, 6.3, "Refuge H"), tags: { name: "Refuge H", tourism: "alpine_hut", ...tags } });
    const merged = buildCatalogue({
      read: [cell("N45E006", response("FR", object(1, { capacity: "10" }), object(2, { "capacity:winter_room": "30" })))],
      unread: [], previous: [], contours: [], today: TODAY, decisions: [{ decision: "meme", garder: "node/1", autre: "node/2" }],
    });
    expect(merged.structures.map((s) => s.claims)).toEqual([[]]);
    expect(merged.withheld).toMatchObject([{ refs: ["node/1", "node/2"], capacite: ["10"], capaciteHiver: ["30"] }]);
  });

  it("range par case et compte par pays", () => {
    expect(first.index.cells).toEqual({ N45E006: 1, N45E007: 1 });
    expect(first.index.counts).toEqual({ total: 2, missing: 0, byCountry: { FR: 1, IT: 2 } });
    expect(first.index).toMatchObject({ licence: "ODbL 1.0", dataDate: "2026-12-23", unread: [] });
  });

  it("une case non lue est nommée et garde ce qu'elle avait", () => {
    const next = buildCatalogue({ read: [], unread: ["N45E006", "N45E007"], previous: first.structures, contours: [], today: "2027-01-10" });
    expect(next.index.unread).toEqual(["N45E006", "N45E007"]);
    expect(next.structures).toEqual(first.structures);
    expect(next.changes.missing).toEqual([]);
  });

  it("une case lue et vide est comptée à zéro", () => {
    expect(build([cell("N45E006", response("FR"))]).index.cells).toEqual({ N45E006: 0 });
  });

  it("un centre hors des cases de la zone n'entre pas", () => {
    expect(build([cell("N45E006", response("FR", hut(3, 49, 6.5, "Loin")))]).structures).toEqual([]);
  });

  it("une paire publiée et à relire porte les deux identifiants", () => {
    const { structures, toReview } = build([cell("N45E006", response("FR", hut(5, 45.5, 6.5, "Refuge C"), hut(6, 45.5001, 6.5, "Local d'hiver")))]);
    expect(structures).toHaveLength(2);
    expect([toReview[0].keptId, toReview[0].otherId].sort()).toEqual(structures.map((s) => s.id).sort());
  });

  it("une structure publiée dont le pays n'est plus trouvé est gardée et marquée absente", () => {
    const lost = hut(7, 45.3, 6.3, "Refuge D");
    const before = build([cell("N45E006", response("FR", lost))]).structures;
    const noCountry = { elements: [lost, { type: "area", id: 1, tags: { "ISO3166-1": "FR" } }] };
    const next = build([cell("N45E006", noCountry)], [], before);
    expect(next.structures).toMatchObject([{ id: before[0].id, missingSince: TODAY }]);
    expect(next.changes.retired).toEqual([]);
  });

  it("une case dont la réponse gardée n'a pas de zones est non lue", () => {
    const next = build([cell("N45E006", { elements: [hut(8, 45.3, 6.3, "Refuge E")] })]);
    expect(next.index.unread).toEqual(["N45E006"]);
    expect(next.index.cells).toEqual({});
  });

  it("la date de collecte est le jour de lecture des cases, pas celui de l'assemblage", () => {
    const old = { cell: "N45E006", parts: [{ collectedOn: "2026-11-02", data: response("FR", hut(9, 45.3, 6.3, "Refuge F")) }] };
    const made = buildCatalogue({ read: [old, cell("N45E007", response("IT"))], unread: [], previous: [], contours: [], today: TODAY });
    expect(made.index.collectedOn).toBe("2026-11-02");
    expect(made.structures[0].references[0].collectedOn).toBe("2026-11-02");
  });

  it("un second assemblage sur le premier rend le même catalogue", () => {
    const read = [cell("N45E006", response("FR", hut(10, 45.3, 6.3, "Refuge G"), hut(11, 45.3018, 6.3, "Refuge G")))];
    const once = build(read);
    expect(build(read, [], once.structures).structures).toEqual(once.structures);
  });

  it("un objet écarté à la main est rejeté avant les doublons ; sa fiche publiée est retirée, pas absente", () => {
    const house = hut(12, 45.3, 6.3, "Maison de vacances");
    const before = build([cell("N45E006", response("FR", house))]).structures;
    const exclusion = { ref: "node/12", nom: "Maison de vacances", raison: "à louer", preuve: "page lue" };
    const gone = { ...exclusion, ref: "node/13" };
    const next = buildCatalogue({
      read: [cell("N45E006", response("FR", house, hut(14, 45.3001, 6.3, "Maison de vacances")))],
      unread: [], previous: before, contours: [], today: TODAY, exclusions: [exclusion, gone],
    });
    expect(next.structures.map((s) => s.references[0].ref)).toEqual(["node/14"]);
    expect(next.structures[0].references).toHaveLength(1);
    expect(next.rejected).toEqual([{ ref: "node/12", reason: "écarté à la main" }]);
    expect(next.exclusions).toEqual({ applied: [exclusion], gone: [gone] });
    const alone = buildCatalogue({ read: [cell("N45E006", response("FR", house))], unread: [], previous: before, contours: [], today: TODAY, exclusions: [exclusion] });
    expect(alone.structures).toEqual([]);
    expect(alone.changes).toMatchObject({ retired: [before[0].id], missing: [] });
  });

  it("compte les rejets par motif", () => {
    const closed = hut(4, 45.1, 6.1, "Privé");
    Object.assign(closed.tags, { access: "private" });
    expect(build([cell("N45E006", response("FR", closed))]).rejected).toEqual([{ ref: "node/4", reason: "accès privé ou interdit" }]);
  });
});

describe("anciennes adresses", () => {
  const sheet = (id: string, ...refs: string[]) =>
    structure({ id, references: refs.map((ref) => ({ source: "osm" as const, ref, url: null, sourceDate: null, collectedOn: TODAY })) });

  it("une fiche réunie à une autre mène à elle ; sans destination, pas d'entrée", () => {
    const previous = [sheet("a", "node/1"), sheet("b", "node/2"), sheet("c", "node/3")];
    expect(movedAddresses({}, previous, [sheet("b", "node/2", "node/1")])).toEqual({ a: "b" });
  });

  it("les chaînes sont résolues et les entrées précédentes gardées, triées", () => {
    const previous = [sheet("b", "node/2", "node/1"), sheet("c", "node/3")];
    expect(Object.entries(movedAddresses({ z: "c", a: "b" }, previous, [sheet("c", "node/3", "node/2", "node/1")])))
      .toEqual([["a", "c"], ["b", "c"], ["z", "c"]]);
  });

  it("destination disparue ou ancien identifiant republié : l'entrée tombe", () => {
    expect(movedAddresses({ a: "x", b: "c" }, [], [sheet("b", "node/2"), sheet("c", "node/3")])).toEqual({});
  });

  it("l'assemblage les met dans l'index", () => {
    const one = build([cell("N45E006", response("FR", hut(20, 45.3, 6.3, "Refuge H"), hut(21, 45.31, 6.3, "Refuge I")))]);
    const [kept, other] = ["node/20", "node/21"].map((ref) => one.structures.find((s) => s.references[0].ref === ref)!.id);
    const two = buildCatalogue({
      read: [cell("N45E006", response("FR", hut(20, 45.3, 6.3, "Refuge H"), hut(21, 45.3001, 6.3, "Refuge H")))],
      unread: [], previous: one.structures, previousMoved: { ancien: other }, contours: [], today: TODAY,
    });
    expect(two.index.moved).toEqual({ [other]: kept, ancien: kept });
  });
});
