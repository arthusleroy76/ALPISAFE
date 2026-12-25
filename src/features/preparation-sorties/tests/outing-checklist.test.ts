import { describe, expect, it } from "vitest";
import {
  addItem, applyModel, describeModel, durationOf, ITEM_MAX, ITEMS_MAX, makeModel, MODEL_NAME_MAX, MODELS_MAX, parseModels, publishedListsFor,
  readItems, removeModel, saveModel, sortModels, toggleItem, type Item, type Model,
} from "@/features/preparation-sorties/logique/sortie/checklist";

const items: Item[] = [{ label: "Casque", done: true }, { label: "Frontale", done: false }];
const model: Model = { name: "Alpi été", activity: "alpinisme", season: "ete", duration: "jour", labels: ["Casque", "Frontale"] };
const many = (count: number) => Array.from({ length: count }, (_, i) => ({ label: `Ligne ${i}`, done: false }));

describe("lignes de la checklist", () => {
  it("ajoute une ligne décochée, aux espaces nettoyés et à la longueur bornée", () => {
    expect(addItem([], "  Gants   chauds ")).toEqual([{ label: "Gants chauds", done: false }]);
    expect(addItem([], "x".repeat(200))[0].label).toHaveLength(ITEM_MAX);
  });

  it("rend la même liste quand il n'y a rien à ajouter : vide, doublon ou liste pleine", () => {
    for (const raw of ["", "   ", "casque", " CASQUE "]) expect(addItem(items, raw), raw).toBe(items);
    const full = many(ITEMS_MAX);
    expect(addItem(full, "Une de plus")).toBe(full);
  });

  it("coche et décoche la seule ligne visée", () => {
    expect(toggleItem(items, "Frontale")).toEqual([items[0], { label: "Frontale", done: true }]);
    expect(toggleItem(items, "Casque")[0].done).toBe(false);
  });

  it("relit des lignes abîmées sans rien cocher qui ne l'était pas", () => {
    expect(readItems("?")).toEqual([]);
    expect(readItems([{ label: "Casque", done: "oui" }, { label: "casque", done: true }, { label: 3 }, null, { label: "  " }, { label: "Eau", done: true }])).toEqual([
      { label: "Casque", done: false }, { label: "Eau", done: true },
    ]);
    expect(readItems(many(ITEMS_MAX + 5))).toHaveLength(ITEMS_MAX);
  });
});

describe("modèles", () => {
  it("la durée vient du nombre de jours, et reste inconnue si la saisie est fausse", () => {
    expect(durationOf("")).toBe("jour");
    expect(durationOf("1")).toBe("jour");
    expect(durationOf("3")).toBe("plusieurs");
    expect(durationOf("deux")).toBe("");
  });

  it("garde les lignes sans les cases, avec l'activité, la saison choisie et la durée", () => {
    expect(makeModel(" Alpi  été ", items, "alpinisme", "ete", "")).toEqual(model);
    expect(makeModel("x".repeat(99), items, "", "toute", "2")).toMatchObject({ activity: "", duration: "plusieurs", name: "x".repeat(MODEL_NAME_MAX) });
    expect(makeModel("  ", items, "ski", "hiver", "1")).toBeNull();
    expect(makeModel("Vide", [], "ski", "hiver", "1")).toBeNull();
  });

  it("remplace le modèle du même nom, sans en ajouter au-delà de la limite", () => {
    const next = { ...model, name: "ALPI ÉTÉ".toLowerCase(), labels: ["Corde"] };
    expect(saveModel([model], next)).toEqual([next]);
    const full = Array.from({ length: MODELS_MAX }, (_, i) => ({ ...model, name: `M${i}` }));
    expect(saveModel(full, { ...model, name: "Nouveau" })).toBe(full);
    expect(saveModel(full, { ...model, name: "m0", labels: ["Eau"] })).toHaveLength(MODELS_MAX);
    expect(removeModel([model, next], model.name)).toEqual([]);
  });

  it("propose d'abord ceux de la même activité et de la même durée, la saison ne décidant rien", () => {
    const winter = { ...model, name: "Alpi hiver", season: "hiver" as const };
    const long = { ...model, name: "Alpi long", duration: "plusieurs" as const };
    const ski = { ...model, name: "Ski", activity: "ski" as const };
    expect(sortModels([ski, winter, long, model], "alpinisme", "1")).toEqual({ matching: [winter, model], others: [ski, long] });
    // Sans activité choisie ou avec une durée fausse, rien n'est annoncé comme correspondant.
    expect(sortModels([model], "", "1")).toEqual({ matching: [], others: [model] });
    expect(sortModels([{ ...model, duration: "" }], "alpinisme", "deux").matching).toEqual([]);
  });

  it("reprendre un modèle ajoute les lignes manquantes décochées, sans retirer ni décocher", () => {
    expect(applyModel([{ label: "casque", done: true }, { label: "Eau", done: false }], model)).toEqual([
      { label: "casque", done: true }, { label: "Eau", done: false }, { label: "Frontale", done: false },
    ]);
    expect(applyModel(many(ITEMS_MAX), model)).toHaveLength(ITEMS_MAX);
  });

  it("se nomme avec son activité, sa saison et sa durée", () => {
    expect(describeModel(model)).toBe("Alpi été (alpinisme, été, 1 jour)");
    expect(describeModel({ ...model, activity: "", season: "toute", duration: "" })).toBe("Alpi été (activité non précisée, toute l’année)");
  });

  it("relit le stockage de l'appareil en écartant ce qui est abîmé", () => {
    for (const raw of [null, "", "{", "3", "{}"]) expect(parseModels(raw), String(raw)).toEqual([]);
    const raw = JSON.stringify([model, { ...model, name: "" }, { name: "Sans ligne", labels: [] }, { name: "alpi été", labels: ["x"] }, { name: "Abîmé", activity: "voile", season: "mousson", duration: 4, labels: ["Eau", 2, "eau"] }]);
    expect(parseModels(raw)).toEqual([model, { name: "Abîmé", activity: "", season: "toute", duration: "", labels: ["Eau"] }]);
  });
});

describe("listes publiées ailleurs", () => {
  it("ne propose que les listes relevées, avec éditeur et date", () => {
    expect(publishedListsFor("ski").map((l) => l.publisher)).toEqual(["Club Alpin Suisse"]);
    expect(publishedListsFor("randonnee").map((l) => l.publisher)).toEqual(["FFRandonnée"]);
    expect(publishedListsFor("")).toHaveLength(2);
    for (const activity of ["alpinisme", "escalade", "via-ferrata"] as const) expect(publishedListsFor(activity)).toEqual([]);
    for (const list of publishedListsFor("")) {
      expect(list.url).toMatch(/^https:\/\//);
      expect(list.dated).toMatch(/20\d\d/);
    }
  });
});
