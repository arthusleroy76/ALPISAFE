import { describe, expect, it } from "vitest";
import { readOfficialDecisions } from "../../../../scripts/lib/decisions";
import { covered, linkOfficial, officialName, type Official, type OfficialDecision, type OfficialIndex } from "@/features/refuges/logique/catalogue/officiel";
import { structure } from "./fixtures-catalogue";

/** Déplace vers le nord de `m` mètres. */
const north = (m: number) => 45.5 + m / 111_195;
const official = (name: string | null, m = 0, part: Partial<Official> = {}): Official => ({
  source: "ign", ref: `${name}-${m}`, name, nature: "Refuge non gardé", altitude: null, lat: north(m), lng: 6.5,
  confirmedOn: null, date: "2026-11-12", url: null, unusable: false, ...part,
});
const linked = (records: Official[], ...structures: ReturnType<typeof structure>[]) =>
  linkOfficial(records, structures).links.map((link) => [link.record.name, link.structureId]);

describe("nom comparé", () => {
  it("ignore type, organisme, accents et articles", () => {
    expect(officialName("Blüemlisalphütte SAC")).toBe(officialName("Blüemlisalphütte"));
    expect(officialName("Rifugio Antermoia - CAI")).toBe(officialName("ANTERMOIA"));
    expect(officialName("Bivacco Sergio Baroni")).toBe(officialName("BARONI Sergio"));
    expect(officialName("Cabane des Audannes CAS")).toBe("audannes");
    expect(officialName("Refuge")).toBe("");
  });
});

describe("liaison d'une fiche à une structure", () => {
  const goûter = structure({ id: "r1", name: "Refuge du Goûter" });

  it("même nom à 150 m au plus", () => {
    expect(linked([official("Refuge du Gouter", 140)], goûter)).toEqual([["Refuge du Gouter", "r1"]]);
    expect(linked([official("Refuge du Gouter", 200)], goûter)).toEqual([]);
  });

  it("par un autre nom de la structure", () => {
    expect(linked([official("Refuge Vallot", 20)], structure({ id: "r2", name: "Abri X", otherNames: [{ lang: null, name: "Refuge Vallot" }] }))).toHaveLength(1);
  });

  it("nom inclus dans l'autre : à 50 m au plus, avec un mot distinctif de quatre lettres", () => {
    const denza = structure({ id: "r3", name: "Rifugio Francesco Denza" });
    expect(linked([official("Rifugio Denza", 40)], denza)).toHaveLength(1);
    expect(linked([official("Rifugio Denza", 80)], denza)).toEqual([]);
    expect(linked([official("Cabane du Col", 10)], structure({ name: "Cabane du Col Vert" }))).toEqual([]);
  });

  it("homonyme à plus de 300 m : ni liée, ni à relire", () => {
    const result = linkOfficial([official("Refuge du Goûter", 500)], [goûter]);
    expect([result.links, result.review]).toEqual([[], []]);
    expect(result.none).toHaveLength(1);
  });

  it("nom différent ou même nom entre 150 et 300 m : à relire", () => {
    const result = linkOfficial([official("Refuge de Tête Rousse", 10), official("Refuge du Goûter", 250)], [goûter]);
    expect(result.links).toEqual([]);
    expect(result.review.map((entry) => entry.reason).sort()).toEqual(["même nom, à plus de 150 m", "nom différent"]);
  });

  it("deux candidats : rien", () => {
    const result = linkOfficial([official("Refuge du Goûter", 30)], [goûter, structure({ id: "r9", name: "Refuge du Goûter", lat: north(60) })]);
    expect(result.links).toEqual([]);
    expect(result.review[0]).toMatchObject({ reason: "plusieurs candidats" });
  });

  it("structure réclamée par deux fiches de la même source : aucune", () => {
    const result = linkOfficial([official("Refuge du Goûter", 10), official("Refuge du Gouter", 20)], [goûter]);
    expect(result.links).toEqual([]);
    expect(result.review.map((entry) => entry.reason)).toEqual(["structure réclamée par plusieurs fiches", "structure réclamée par plusieurs fiches"]);
  });

  it("deux sources différentes peuvent nommer la même structure", () => {
    expect(linked([official("Refuge du Goûter", 10), official("Refuge du Goûter", 20, { source: "swisstopo" })], goûter)).toHaveLength(2);
  });

  it("jamais entre un bivouac et un refuge", () => {
    const bivouac = structure({ name: "Bivouac du Goûter", category: "bivouac" });
    expect(linked([official("Refuge du Goûter", 5)], bivouac)).toEqual([]);
    expect(linked([official("GOUTER", 5, { nature: "BIVACCO" })], goûter)).toEqual([]);
    expect(linked([official("Bivouac du Goûter", 5, { nature: "" })], goûter)).toEqual([]);
  });

  it("jamais un refuge gardé sur un abri, ni un « Abri » sur un refuge", () => {
    const abri = structure({ name: "Abri du Goûter", category: "abri" });
    expect(linked([official("Refuge du Goûter", 5, { nature: "Refuge gardé" })], abri)).toEqual([]);
    expect(linked([official("Abri du Goûter", 5, { nature: "Abri de montagne" })], goûter)).toEqual([]);
  });

  it("jamais entre un local d'hiver ou une annexe et le refuge voisin", () => {
    expect(linked([official("Refuge du Goûter", 5)], structure({ name: "Refuge du Goûter - local d'hiver" }))).toEqual([]);
    expect(linked([official("Refuge du Goûter", 5)], structure({ name: "Ancien refuge du Goûter" }))).toEqual([]);
  });

  it("fiche sans nom : jamais liée", () => {
    const result = linkOfficial([official(null, 1)], [goûter]);
    expect(result.links).toEqual([]);
    expect(result.unnamed).toHaveLength(1);
  });
});

describe("liaisons relues à la main", () => {
  const at = (ref: string, part: Parameters<typeof structure>[0] = {}) =>
    structure({ references: [{ source: "osm", ref, url: null, sourceDate: null, collectedOn: "2026-12-25" }], ...part });
  const goûter = at("way/1", { id: "r1", name: "Refuge du Goûter" });
  const chalet = at("way/2", { id: "r2", name: "Chalet Neuf", category: "abri", lat: north(1000) });
  const decide = (record: Official, target: string | null): OfficialDecision => ({ source: record.source, ref: record.ref, structure: target });

  it("liaison forcée malgré le nom, la nature et une distance de plus de 150 m", () => {
    const record = official("Refuge du Goûter", 750);
    const result = linkOfficial([record], [goûter, chalet], [decide(record, "way/2")]);
    expect(result.links).toMatchObject([{ structureId: "r2", distanceM: 250 }]);
    expect(result.review).toEqual([]);
    expect(result.decided).toEqual([decide(record, "way/2")]);
  });

  it("à plus de 300 m : à relire, avec le motif", () => {
    const record = official("Refuge du Goûter", 5);
    const result = linkOfficial([record], [goûter, chalet], [decide(record, "way/2")]);
    expect(result.links).toEqual([]);
    expect(result.review).toMatchObject([{ reason: "décision relue, structure à plus de 300 m", candidates: [{ id: "r2" }] }]);
  });

  it("null : jamais reliée, ni à relire, comptée à part", () => {
    const record = official("Refuge du Goûter", 5);
    const result = linkOfficial([record], [goûter], [decide(record, null)]);
    expect([result.links, result.review, result.none]).toEqual([[], [], []]);
    expect(result.dismissed).toEqual([record]);
  });

  it("une fiche qui réunit deux bivouacs est reliée aux deux", () => {
    const both = official("FELTRE e BODO Walter", 0, { source: "venetie", nature: "Bivacco" });
    const pair = [at("way/1", { id: "r1" }), at("way/2", { id: "r2", lat: north(12) })];
    const decide = (ref: string): OfficialDecision => ({ source: "venetie", ref: both.ref, structure: ref });
    const result = linkOfficial([both], pair, [decide("way/1"), decide("way/2")]);
    expect(result.links.map((link) => link.structureId)).toEqual(["r1", "r2"]);
    expect(result.review).toEqual([]);
  });

  it("une structure prise par une décision ne peut pas être réclamée par une autre fiche de la même source", () => {
    const decided = official("Cabane Ailleurs", 100);
    const claimer = official("Refuge du Goûter", 5);
    const elsewhere = official("Refuge du Goûter", 6, { source: "swisstopo" });
    const result = linkOfficial([claimer, decided, elsewhere], [goûter], [decide(decided, "way/1")]);
    expect(result.links.map((link) => link.record.ref)).toEqual([decided.ref, elsewhere.ref]);
    expect(result.review).toMatchObject([{ record: { ref: claimer.ref }, reason: "structure déjà prise par une décision" }]);
  });

  it("deux décisions d'une même source qui aboutissent à la même structure : à relire", () => {
    const both = at("way/1", { id: "r1" });
    both.references.push({ ...both.references[0], ref: "node/9" });
    const [a, b] = [official("A", 5), official("B", 6)];
    const result = linkOfficial([a, b], [both], [decide(a, "way/1"), decide(b, "node/9")]);
    expect(result.links).toEqual([]);
    expect(result.review).toHaveLength(2);
  });

  it("fiche ou structure disparue : décision sans objet, la fiche suit la règle ordinaire", () => {
    const record = official("Refuge du Goûter", 5);
    const gone = { source: "ign" as const, ref: "disparue", structure: "way/1" };
    const result = linkOfficial([record], [goûter], [decide(record, "way/404"), gone]);
    expect(result.links).toMatchObject([{ structureId: "r1" }]);
    expect(result.gone).toEqual([decide(record, "way/404"), gone]);
    expect(result.decided).toEqual([]);
  });
});

describe("fichier des liaisons", () => {
  const entry = { source: "ign", ref: "A", structure: "way/1" };

  it("accepte une liste correcte, null compris", () => {
    expect(readOfficialDecisions([entry, { ...entry, ref: "B", structure: null }])).toHaveLength(2);
  });

  it("accepte une fiche qui réunit deux lieux", () => {
    expect(readOfficialDecisions([entry, { ...entry, structure: "way/2" }])).toHaveLength(2);
  });

  it.each([
    ["source inconnue", [{ ...entry, source: "osm" }]],
    ["référence vide", [{ ...entry, ref: "" }]],
    ["structure mal écrite", [{ ...entry, structure: "r1" }]],
    ["structure absente", [{ source: "ign", ref: "A" }]],
    ["fiche reliée et jamais reliée", [entry, { ...entry, structure: null }]],
    ["jamais reliée, puis reliée", [{ ...entry, structure: null }, entry]],
    ["paire en double", [entry, { ...entry }]],
    ["structure donnée deux fois à une source", [entry, { ...entry, ref: "B" }]],
  ])("%s : arrêt", (_, json) => {
    expect(() => readOfficialDecisions(json)).toThrow(/decisions-officiel/);
  });
});

describe("zone couverte par les listes lues", () => {
  const index = { sources: [{ id: "trente", bbox: [10.4, 45.7, 12, 46.5] }], cells: [] } as unknown as OfficialIndex;
  const at = (countries: string[], region: string | null, lat = 46, lng = 11) => covered({ countries, region, lat, lng }, index);

  it("France, Suisse, Liechtenstein, Vénétie, Trentin ; pas l'Autriche, la Slovénie ni le Tyrol du Sud", () => {
    expect([at(["FR"], null), at(["CH"], null), at(["LI"], null), at(["IT"], "Vénétie"), at(["IT"], "Trentin-Haut-Adige")]).toEqual([true, true, true, true, true]);
    expect([at(["AT"], null), at(["SI"], null), at(["IT"], "Lombardie"), at(["IT"], "Trentin-Haut-Adige", 46.9)]).toEqual([false, false, false, false]);
  });
});
