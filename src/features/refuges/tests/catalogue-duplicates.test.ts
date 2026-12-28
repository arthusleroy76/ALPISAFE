import { readdirSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { readDuplicateDecisions, readExclusions } from "../../../../scripts/lib/decisions";
import { mergeDuplicates, type Decision } from "@/features/refuges/logique/catalogue/duplicates";
import { applyRegistry } from "@/features/refuges/logique/catalogue/registry";
import type { Claim } from "@/features/refuges/logique/catalogue/claims";
import type { Category, Structure } from "@/features/refuges/logique/catalogue/structure";

const TODAY = "2026-12-25";
/** Un millième de degré de latitude : environ 111 m. */
const at = (metres: number) => 45.5 + metres / 111_195;

function structure(osm: string, name: string | null, metres = 0, category: Category = "refuge", more: Partial<Structure> = {}): Structure {
  return {
    id: "", name, otherNames: [], category, lat: at(metres), lng: 6.5, altitude: null, countries: ["FR"], region: null, massif: null,
    references: [{ source: "osm", ref: osm, url: null, sourceDate: null, collectedOn: TODAY }], claims: [], missingSince: null, ...more,
  };
}
const info = (ref: string) => ({ source: "refuges.info" as const, ref, url: null, sourceDate: null, collectedOn: TODAY });
const refs = (s: Structure) => s.references.map((r) => r.ref);

describe("doublons", () => {
  it("les services ne changent pas la fiche qui reste", () => {
    const one = (field: Claim["field"]): Claim => ({ field, value: "oui", source: "osm", sourceDate: null, collectedOn: TODAY, confirmedOn: null, author: null, level: "importe", validDays: null });
    const { structures } = mergeDuplicates([
      structure("node/1", "Cabane Rossi", 0, "cabane", { claims: [one("eau")] }),
      structure("node/2", "Cabane Rossi", 50, "cabane", { claims: [one("douche"), one("toilettes")] }),
    ]);
    expect(refs(structures[0])).toEqual(["node/1", "node/2"]);
  });

  it("les champs ajoutés au modèle ne changent pas la fiche qui reste", () => {
    const one = (field: Claim["field"]): Claim => ({ field, value: "oui", source: "osm", sourceDate: null, collectedOn: TODAY, confirmedOn: null, author: null, level: "importe", validDays: null });
    const { structures } = mergeDuplicates([
      structure("node/1", "Cabane Rossi", 0, "cabane", { claims: [one("eau")] }),
      structure("node/2", "Cabane Rossi", 50, "cabane", { claims: (["lits", "cuisine", "chiens", "especes", "carte", "nuitee", "fermeACle"] as const).map(one) }),
    ]);
    expect(refs(structures[0])).toEqual(["node/1", "node/2"]);
  });

  it("même objet lu dans deux cases : un seul enregistrement, les deux pays", () => {
    const { structures, toReview } = mergeDuplicates([structure("way/1", "Cabane", 0, "cabane"), structure("way/1", "Cabane", 0, "cabane", { countries: ["CH"] })]);
    expect(structures).toHaveLength(1);
    expect(structures[0].countries).toEqual(["CH", "FR"]);
    expect(toReview).toEqual([]);
  });

  it("même numéro refuges.info : fusion, les deux références gardées", () => {
    const point = structure("node/1", "Refuge A", 0, "refuge", { references: [...structure("node/1", null).references, info("9")] });
    const building = structure("way/2", "Autre nom", 30, "refuge", { altitude: 2000, references: [...structure("way/2", null).references, info("9")] });
    const { structures, merges } = mergeDuplicates([point, building]);
    expect(structures).toHaveLength(1);
    expect(refs(structures[0]).sort()).toEqual(["9", "node/1", "way/2"]);
    expect(structures[0].altitude).toBe(2000);
    expect(structures[0].otherNames.map((n) => n.name)).toHaveLength(1);
    expect(merges).toHaveLength(1);
  });

  it("même numéro refuges.info à des kilomètres : à relire, pas de fusion", () => {
    const share = (osm: string, metres: number) => structure(osm, "X " + osm, metres, "refuge", { references: [...structure(osm, null).references, info("9")] });
    const { structures, toReview } = mergeDuplicates([share("node/1", 0), share("node/2", 5000)]);
    expect(structures).toHaveLength(1);
    expect(toReview).toHaveLength(1);
  });

  it("nom distinctif identique, même catégorie, 150 m au plus : fusion", () => {
    expect(mergeDuplicates([structure("node/1", "Refuge de l'Écureuil"), structure("way/2", "Écureuil", 149)]).structures).toHaveLength(1);
  });

  it.each([
    ["même nom à 200 m", structure("node/1", "Refuge des Écrins"), structure("node/2", "Écrins", 200)],
    ["un nom manque, moins de 50 m", structure("node/1", "Refuge des Écrins"), structure("node/2", null, 20)],
    ["sans nom, moins de 50 m", structure("node/1", null), structure("node/2", null, 20)],
  ])("%s, même nature : le premier reste, l'autre part à relire", (_, first, second) => {
    const { structures, toReview } = mergeDuplicates([second, first]);
    expect(structures.map(refs)).toEqual([refs(first)]);
    expect(toReview).toHaveLength(1);
    expect(toReview[0]).toMatchObject({ published: false, other: { references: second.references } });
  });

  it.each([
    ["nom inclus dans l'autre", structure("node/1", "Jarški dom"), structure("node/2", "Jarški dom stari", 100)],
    ["numéro partagé, un mot de plus", structure("node/1", "Cabane - 12"), structure("node/2", "Cabane Double - 12", 296)],
    ["noms différents à moins de 50 m", structure("node/1", "Refuge des Écrins"), structure("node/2", "Chalet Neuf", 20)],
    ["même nom, autre nature", structure("node/1", "Refuge des Écrins"), structure("node/2", "Cabane des Écrins", 100, "cabane")],
    ["sans nom, autre nature", structure("node/1", "Refuge des Écrins"), structure("node/2", null, 20, "abri")],
    ["local d'hiver d'un seul côté", structure("node/1", "Refuge des Écrins"), structure("node/2", "Écrins Winterraum", 200)],
  ])("%s : les deux publiés, la paire à relire", (_, first, second) => {
    const { structures, toReview } = mergeDuplicates([first, second]);
    expect(structures).toHaveLength(2);
    expect(toReview).toMatchObject([{ published: true }]);
  });

  it("une raison d'écarter l'emporte, même si un autre voisin n'est que proche", () => {
    const { structures, toReview } = mergeDuplicates([
      structure("node/1", "Refuge des Écrins annexe"), structure("node/2", "Refuge des Écrins", 250), structure("node/3", "Écrins", 450),
    ]);
    expect(structures.map(refs)).toEqual([["node/1"], ["node/2"]]);
    expect(toReview.filter((d) => !d.published)).toMatchObject([{ reason: "même nom", other: { references: [{ ref: "node/3" }] } }]);
  });

  it("une paire publiée se note dans le même sens, que ses fiches aient déjà été publiées ou non", () => {
    const pair = [structure("node/1", "Borie", 0, "abri"), structure("node/2", "Borie et Enclos", 200, "abri", { references: [...structure("node/2", null).references, info("9")] }),
      structure("node/3", "Borne", 2000), structure("node/4", "Borne Neuve", 2200)];
    const written = (published: Set<string>) => mergeDuplicates(pair, published).toReview.map((d) => [d.kept.references[0].ref, d.other.references[0].ref]);
    expect(written(new Set())).toHaveLength(2);
    expect(written(new Set(["osm:node/1", "osm:node/2"]))).toEqual(written(new Set()));
  });

  it("dans une paire dont une fiche est écartée, celle déjà publiée reste", () => {
    const short = structure("node/1", "Refuge des Écrins");
    const rich = structure("node/2", "Écrins", 200, "refuge", { references: [...structure("node/2", null).references, info("9")] });
    expect(mergeDuplicates([short, rich]).structures.map((s) => s.references[0].ref)).toEqual(["node/2"]);
    expect(mergeDuplicates([short, rich], new Set(["osm:node/1"])).structures.map((s) => s.references[0].ref)).toEqual(["node/1"]);
  });

  it("noms différents à plus de 50 m, ou même nom à plus de 300 m : deux structures", () => {
    const { structures, toReview } = mergeDuplicates([structure("node/1", "Refuge A"), structure("node/2", "Refuge B", 60), structure("node/3", "Refuge A", 500)]);
    expect(structures).toHaveLength(3);
    expect(toReview).toEqual([]);
  });
});

describe("identifiants", () => {
  const run = (current: Structure[], previous: Structure[], today = TODAY, read = () => true) => applyRegistry(current, previous, read, today);
  const first = run([structure("node/1", "Refuge A"), structure("node/2", null, 2000, "abri")], []).structures;

  it("donne un identifiant opaque, le même à chaque import", () => {
    expect(first[0].id).toMatch(/^r[0-9a-f]{12}$/);
    expect(run([structure("node/1", "Refuge A")], []).structures[0].id).toBe(first[0].id);
    expect(new Set(first.map((s) => s.id)).size).toBe(2);
  });

  it("un point devenu bâtiment garde son identifiant, par la référence puis par le nom et la distance", () => {
    const byName = run([structure("way/77", "Refuge A", 40)], first);
    expect(byName.structures.find((s) => refs(s).includes("way/77"))?.id).toBe(first[0].id);
    expect(byName.added).toEqual([]);
    const unnamed = run([structure("way/88", null, 2010, "abri")], first);
    expect(unnamed.structures.find((s) => refs(s).includes("way/88"))?.id).toBe(first[1].id);
  });

  it("une structure absente d'un nouvel import est gardée et marquée, depuis le premier jour", () => {
    const second = run([structure("node/1", "Refuge A")], first, "2027-01-10");
    expect(second.structures).toHaveLength(2);
    expect(second.missing).toEqual([first[1].id]);
    const third = run([structure("node/1", "Refuge A")], second.structures, "2027-02-10");
    expect(third.structures.find((s) => s.id === first[1].id)?.missingSince).toBe("2027-01-10");
    expect(third.missing).toEqual([]);
    const back = run([structure("node/1", "Refuge A"), structure("node/2", null, 2000, "abri")], third.structures, "2027-03-10");
    expect(back.returned).toEqual([first[1].id]);
    expect(back.structures.every((s) => s.missingSince === null)).toBe(true);
  });

  it("une case non lue ne fait disparaître personne", () => {
    const next = run([], first, "2027-01-10", () => false);
    expect(next.structures).toEqual(first);
    expect(next.missing).toEqual([]);
  });

  it("une entrée fondue dans une autre est retirée, pas marquée absente", () => {
    const merged = structure("node/1", "Refuge A", 0, "refuge", { references: [...structure("node/1", null).references, ...structure("node/2", null).references] });
    const next = run([merged], first);
    expect(next.structures).toHaveLength(1);
    expect(next.retired).toEqual([first[1].id]);
  });
});

describe("case non lue et registre", () => {
  const claim = (field: "capacite" | "eau", value: string): Claim => ({
    field, value, source: "osm", sourceDate: null, collectedOn: "2026-11-01", confirmedOn: null, author: null, level: "importe", validDays: null,
  });
  const before = structure("node/1", "Refuge A", 0, "refuge", {
    id: "r000000000001", references: [...structure("node/1", null).references, info("9")], claims: [claim("capacite", "40"), claim("eau", "oui")],
  });
  const unread = () => false;

  it.each([
    ["par le nom et la distance", structure("way/5", "Refuge A", 20)],
    ["par la fiche refuges.info", structure("way/5", "Autre", 20, "refuge", { references: [...structure("way/5", null).references, info("9")] })],
  ])("un candidat ne reprend pas une structure non lue %s", (_, now) => {
    const next = applyRegistry([now], [before], unread, TODAY);
    expect(next.structures).toContainEqual(before);
    expect(next.structures).toHaveLength(2);
  });

  it("par la même référence OSM, ses informations et références absentes du candidat sont gardées", () => {
    const now = structure("node/1", "Refuge A", 0, "refuge", { claims: [claim("capacite", "45")] });
    const [merged, ...rest] = applyRegistry([now], [before], unread, TODAY).structures;
    expect(rest).toEqual([]);
    expect(merged.id).toBe(before.id);
    expect(merged.claims.map((c) => [c.field, c.value])).toEqual([["capacite", "45"], ["eau", "oui"]]);
    expect(refs(merged)).toEqual(["node/1", "9"]);
  });
});

describe("décisions relues à la main", () => {
  const decide = (decision: Decision["decision"], garder = "node/1", autre = "node/2"): Decision => ({ decision, garder, autre });
  const run = (candidates: Structure[], decisions: Decision[], published = new Set<string>()) => mergeDuplicates(candidates, published, decisions);
  const kept = () => structure("node/1", "Refuge A", 0, "cabane", { claims: [] });
  const other = (metres = 400) => structure("node/2", "Chalet B", metres, "refuge", { references: [...structure("node/2", null).references, info("9")] });

  it.each([["gardée lue d'abord", [kept(), other()]], ["écartée lue d'abord", [other(), kept()]]])(
    "meme, %s : fusion malgré nom, nature et distance, sur la base de garder", (_, candidates) => {
      const { structures, merges, toReview, decisions } = run(candidates, [decide("meme")]);
      expect(structures).toHaveLength(1);
      expect(structures[0]).toMatchObject({ name: "Refuge A", category: "cabane", lat: at(0), otherNames: [{ name: "Chalet B" }] });
      expect(refs(structures[0])).toEqual(["node/1", "node/2", "9"]);
      expect(merges).toEqual([{ kept: "osm:node/1", merged: "osm:node/2", reason: "décision relue" }]);
      expect(toReview).toEqual([]);
      expect(decisions.applied).toHaveLength(1);
    });

  it("meme : le nom de l'autre remplit un nom manquant", () => {
    expect(run([structure("node/1", null), structure("node/2", "Bivacco", 10)], [decide("meme")]).structures[0].name).toBe("Bivacco");
  });

  it("meme : la base reste garder même quand une fusion automatique passe avant", () => {
    const twin = structure("node/3", "Refuge A", 20, "cabane", { references: [...structure("node/3", null).references, info("7")] });
    const { structures } = run([twin, kept(), other(100)], [decide("meme")]);
    expect(structures).toHaveLength(1);
    expect(structures[0].references[0].ref).toBe("node/1");
  });

  it("meme : trois objets d'un même lieu, et une décision qui porte sur une fiche déjà fondue", () => {
    const { structures } = run(
      [structure("way/3", null, 30), structure("node/2", null, 20), structure("node/1", "Hütte")],
      [decide("meme"), decide("meme", "node/1", "way/3")],
    );
    expect(structures.map(refs)).toEqual([["node/1", "node/2", "way/3"]]);
  });

  it("meme : l'identifiant publié reste quand la fiche gardée était la fiche écartée", () => {
    const before = applyRegistry([other()], [], () => true, TODAY).structures;
    const next = applyRegistry(run([kept(), other()], [decide("meme")], new Set(["osm:node/2"])).structures, before, () => true, TODAY);
    expect(next.structures).toHaveLength(1);
    expect(next.structures[0]).toMatchObject({ id: before[0].id, name: "Refuge A" });
  });

  it("annexe : l'autre reste hors du catalogue, hors de la liste à relire, et rendue à part", () => {
    const { structures, toReview, annexes } = run([structure("node/2", null, 5), structure("node/1", "Refuge A")], [decide("annexe")]);
    expect(structures.map(refs)).toEqual([["node/1"]]);
    expect(toReview).toEqual([]);
    expect(annexes.map(refs)).toEqual([["node/2"]]);
  });

  it("distincts : ni fusion, ni doute entre elles, les deux publiées", () => {
    const same = [structure("node/1", "Refuge des Écrins"), structure("node/2", "Écrins", 10)];
    const { structures, toReview } = run(same, [decide("distincts", "node/2", "node/1")]);
    expect(structures).toHaveLength(2);
    expect(toReview).toEqual([]);
    const share = (osm: string) => structure(osm, "X", 0, "refuge", { references: [...structure(osm, null).references, info("9")] });
    expect(run([share("node/1"), share("node/2")], [decide("distincts")]).structures).toHaveLength(2);
  });

  it("distincts : un doute avec une troisième structure reste", () => {
    const { structures, toReview } = run(
      [structure("node/1", "Refuge des Écrins"), structure("node/2", "Écrins", 100), structure("node/3", "Écrins", 280)],
      [decide("distincts")],
    );
    expect(structures.map(refs)).toEqual([["node/1"], ["node/2"]]);
    expect(toReview).toMatchObject([{ published: false, other: { references: [{ ref: "node/3" }] } }]);
  });

  it.each(["meme", "annexe"] as const)("%s : sans effet quand les deux objets sont à plus de 500 m", (decision) => {
    const { structures, decisions, annexes } = run([kept(), other(600)], [decide(decision)]);
    expect(structures).toHaveLength(2);
    expect(annexes).toEqual([]);
    expect(decisions).toMatchObject({ applied: [], moved: [{ decision }], gone: [] });
  });

  it("un objet qui n'est plus dans la source : décision sans objet", () => {
    const { structures, decisions } = run([structure("node/2", null)], [decide("annexe")]);
    expect(structures).toHaveLength(1);
    expect(decisions).toMatchObject({ applied: [], moved: [], gone: [decide("annexe")] });
  });
});

describe("fichier des décisions", () => {
  const entry = { decision: "meme", garder: "way/1", autre: "node/2" };

  it("accepte une liste correcte", () => {
    expect(readDuplicateDecisions([entry])).toEqual([entry]);
  });

  it.each([
    ["décision inconnue", [{ ...entry, decision: "peut-etre" }]],
    ["référence mal écrite", [{ ...entry, garder: "1" }]],
    ["paire avec elle-même", [{ ...entry, autre: "way/1" }]],
    ["paire en double, dans l'autre sens", [entry, { decision: "distincts", garder: "node/2", autre: "way/1" }]],
    ["pas une liste", {}],
  ])("%s : arrêt", (_, json) => {
    expect(() => readDuplicateDecisions(json)).toThrow(/decisions-doublons/);
  });
});

describe("fichier des exclusions", () => {
  const entry = { ref: "node/9", nom: "Maison", raison: "à louer", preuve: "page lue" };
  const decided = [{ decision: "distincts" as const, garder: "way/1", autre: "node/2" }];

  it("accepte une liste correcte", () => {
    expect(readExclusions([entry], decided)).toEqual([entry]);
  });

  it.each([
    ["référence mal écrite", [{ ...entry, ref: "9" }]],
    ["sans nom", [{ ...entry, nom: "" }]],
    ["sans raison", [{ ...entry, raison: " " }]],
    ["sans preuve", [{ ...entry, preuve: undefined }]],
    ["en double", [entry, entry]],
    ["citée par une décision de doublon", [{ ...entry, ref: "node/2" }]],
    ["pas une liste", {}],
  ])("%s : arrêt", (_, json) => {
    expect(() => readExclusions(json, decided)).toThrow(/decisions-exclusions/);
  });
});

describe("catalogue publié", () => {
  const root = new URL("../../../../", import.meta.url);
  const json = (path: string) => JSON.parse(readFileSync(new URL(path, root), "utf8"));
  const holder = new Map<string, string>(
    readdirSync(new URL("public/data/refuges/", root)).filter((file) => /^[NS]\d/.test(file))
      .flatMap((file) => (json(`public/data/refuges/${file}`) as { structures: Structure[] }).structures)
      .flatMap((s) => s.references.filter((r) => r.source === "osm").map((r) => [r.ref, s.id] as const)),
  );
  const decisions = readDuplicateDecisions(json("docs/refuges/decisions-doublons.json"));
  const pairs = (kind: Decision["decision"]) => decisions.filter((d) => d.decision === kind);

  it("chaque paire « meme » ne donne qu'une structure", () => {
    expect(pairs("meme").filter((d) => !holder.has(d.garder) || holder.get(d.garder) !== holder.get(d.autre))).toEqual([]);
  });

  it("chaque paire « distincts » en donne deux", () => {
    expect(pairs("distincts").filter((d) => !holder.has(d.garder) || !holder.has(d.autre) || holder.get(d.garder) === holder.get(d.autre))).toEqual([]);
  });

  it("aucun objet écarté à la main n'est publié", () => {
    const exclusions = readExclusions(json("docs/refuges/decisions-exclusions.json"), decisions);
    expect(exclusions.length).toBeGreaterThan(0);
    expect(exclusions.filter((e) => holder.has(e.ref))).toEqual([]);
  });

  it("chaque ancienne adresse mène à une fiche publiée", () => {
    const published = new Set(holder.values());
    const moved = Object.entries((json("public/data/refuges/index.json") as { moved?: Record<string, string> }).moved ?? {});
    expect(moved.length).toBeGreaterThan(0);
    expect(moved.filter(([old, to]) => published.has(old) || !published.has(to))).toEqual([]);
  });

  it("aucune fiche « annexe » écartée n'est publiée", () => {
    expect(pairs("annexe").filter((d) => holder.has(d.autre))).toEqual([]);
  });
});
