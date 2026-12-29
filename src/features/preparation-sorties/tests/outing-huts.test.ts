import { describe, expect, it } from "vitest";
import { writeGiven } from "@/features/carnet/logique/donner";
import { checkStep, newDraft, withContent } from "@/features/preparation-sorties/logique/parcours/draft";
import type { PrepPlace } from "@/features/preparation-sorties/logique/parcours/prep";
import { prepStates } from "@/features/preparation-sorties/logique/parcours/states";
import { describeHut, HUTS_MAX, keepHut, readHuts, removeHut, type KeptHut } from "@/features/preparation-sorties/logique/sortie/huts";
import { mergeOutings } from "@/features/preparation-sorties/logique/sortie/merge";
import { readSavedOuting, type SavedOuting } from "@/features/preparation-sorties/logique/sortie/saved";

const hut = { id: 7, name: "Refuge <fictif>", kind: "refuge gardé", altitude: 2450, places: 40, state: null, link: "https://www.refuges.info/point/7/refuge/refuge-fictif/", lng: 6.3, lat: 45 };

describe("refuges notés dans la sortie", () => {
  it("note un refuge avec le jour de la copie, sans coordonnées ni texte des contributeurs", () => {
    const list = keepHut([], hut, "2030-07-01");
    expect(list).toEqual([{ id: 7, name: "Refuge <fictif>", kind: "refuge gardé", altitude: 2450, places: 40, state: null, link: hut.link, keptOn: "2030-07-01" }]);
  });
  it("rend la même liste quand le refuge est déjà noté ou que la liste est pleine", () => {
    const list = keepHut([], hut, "2030-07-01");
    expect(keepHut(list, hut, "2030-07-02")).toBe(list);
    const full: KeptHut[] = Array.from({ length: HUTS_MAX }, (_, i) => ({ ...list[0], id: 100 + i }));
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
