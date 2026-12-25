import { describe, expect, it } from "vitest";
import { mergeDuplicates } from "@/features/refuges/logique/catalogue/duplicates";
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
