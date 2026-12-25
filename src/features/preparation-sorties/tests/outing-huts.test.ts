import { describe, expect, it } from "vitest";
import { describeHut, HUTS_MAX, keepHut, readHuts, removeHut, type KeptHut } from "@/features/preparation-sorties/logique/sortie/huts";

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
