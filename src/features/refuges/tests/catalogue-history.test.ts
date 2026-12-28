import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { StructureSheet } from "@/features/refuges/composants/catalogue/StructureSheet";
import { TextsProvider } from "@/features/refuges/composants/catalogue/texts";
import { createCatalogue } from "@/features/refuges/donnees/catalogue";
import { buildCatalogue } from "@/features/refuges/logique/catalogue/build";
import { cellOf } from "@/features/refuges/logique/catalogue/cells";
import type { Claim, ClaimField } from "@/features/refuges/logique/catalogue/claims";
import { changesBetween } from "@/features/refuges/logique/catalogue/history";
import { packPoints } from "@/features/refuges/logique/catalogue/points";
import { applyRegistry } from "@/features/refuges/logique/catalogue/registry";
import { sheet } from "@/features/refuges/logique/catalogue/sheet";
import type { Change, Reference, Structure } from "@/features/refuges/logique/catalogue/structure";
import { de } from "@/shared/i18n/refuges/de";
import { en } from "@/shared/i18n/refuges/en";
import { es } from "@/shared/i18n/refuges/es";
import { fr } from "@/shared/i18n/refuges/fr";
import { it as italian } from "@/shared/i18n/refuges/it";
import { readPrevious, replaceFolder } from "../../../../scripts/lib/catalogue-files";
import { claim, structure, TODAY } from "./fixtures-catalogue";

const BEFORE = "2026-08-03";
const AFTER = "2027-01-12";

const object = (ref: string, sourceDate: string | null): Reference => ({ source: "osm", ref, url: null, sourceDate, collectedOn: TODAY });
const info = (ref: string): Reference => ({ source: "refuges.info", ref, url: null, sourceDate: null, collectedOn: TODAY });
const of = (field: ClaimField, value: string, part: Partial<Claim> = {}) => claim({ field, value, level: "importe", confirmedOn: null, ...part });
const at = (sourceDate: string | null, claims: Claim[], part: Partial<Structure> = {}) =>
  structure({ references: [object("node/1", sourceDate)], claims, ...part });
const changed = (before: Claim[], now: Claim[]) =>
  changesBetween(at(BEFORE, before), at(AFTER, now)).map(({ field, from, to }) => [field, from, to]);

describe("ce qui est enregistré", () => {
  it("une valeur remplacée : champ, source, anciennes et nouvelles valeurs, les deux dates", () => {
    expect(changesBetween(at(BEFORE, [of("capacite", "40")]), at(AFTER, [of("capacite", "52")])))
      .toEqual([{ field: "capacite", source: "osm", from: ["40"], to: ["52"], after: BEFORE, by: AFTER }]);
  });

  it("apparition, disparition et « inconnu » : rien", () => {
    expect(changed([], [of("capacite", "52")])).toEqual([]);
    expect(changed([of("capacite", "40")], [])).toEqual([]);
    expect(changed([of("acces", "restreint")], [of("acces", "inconnu")])).toEqual([]);
  });

  it("valeurs multiples : l'ensemble compte, ni l'ordre ni les répétitions ; il est trié", () => {
    const list = (...values: string[]) => values.map((value) => of("capacite", value));
    expect(changed(list("40", "52"), list("52", "40", "40"))).toEqual([]);
    expect(changed(list("52", "40"), list("60", "40"))).toEqual([["capacite", ["40", "52"], ["40", "60"]]]);
    expect(changed(list("40", "52"), list("52"))).toEqual([["capacite", ["40", "52"], ["52"]]]);
  });

  it("une autre source qu'OpenStreetMap n'est pas suivie", () => {
    const value = (v: string) => of("capacite", v, { source: "refuges.info" });
    expect(changed([value("40")], [value("52")])).toEqual([]);
  });

  it("ni les sites ni l'exploitant ; les autres champs dans leur ordre", () => {
    const all = (suffix: "a" | "b") => [
      of("fermeACle", suffix), of("douche", suffix), of("capacite", suffix), of("periodeHabituelle", suffix), of("ouverture", suffix),
      of("site", suffix), of("siteReservation", suffix), of("exploitant", suffix), of("reservationPossible", suffix), of("eau", suffix),
    ];
    expect(changed(all("a"), all("b")).map(([field]) => field))
      .toEqual(["ouverture", "periodeHabituelle", "capacite", "eau", "douche", "reservationPossible", "fermeACle"]);
  });

  it("date qui n'a pas avancé, absente avant ou mal formée : rien", () => {
    const run = (before: string | null, now: string | null) => changesBetween(at(before, [of("capacite", "40")]), at(now, [of("capacite", "52")]));
    for (const [before, now] of [[AFTER, AFTER], [AFTER, BEFORE], [null, AFTER], [BEFORE, null], ["hier", AFTER], [BEFORE, "2027-13-40"]]) {
      expect(run(before, now), `${before} ${now}`).toEqual([]);
    }
  });

  it("d'autres objets OpenStreetMap avant et après : rien", () => {
    const before = at(BEFORE, [of("capacite", "40")]);
    const claims = [of("capacite", "52")];
    for (const references of [[object("way/9", AFTER)], [object("node/1", AFTER), object("node/2", AFTER)]]) {
      expect(changesBetween(before, structure({ references, claims }))).toEqual([]);
    }
    // Une fiche d'une autre source n'est pas un objet OpenStreetMap.
    expect(changesBetween(before, structure({ references: [object("node/1", AFTER), info("9")], claims }))).toHaveLength(1);
  });

  const pair = (one: string | null, two: string | null, value: string) =>
    structure({ references: [object("node/1", one), object("node/2", two)], claims: [of("capacite", value)] });

  it("plusieurs objets, comparés un à un : les dates sont celles des objets modifiés", () => {
    // L'objet le plus récent n'a pas bougé : il ne borne pas le changement de l'autre.
    expect(changesBetween(pair("2026-01-01", "2026-08-01", "40"), pair("2026-05-01", "2026-08-01", "52")))
      .toMatchObject([{ after: "2026-01-01", by: "2026-05-01" }]);
    expect(changesBetween(pair("2026-01-01", "2026-03-01", "40"), pair("2026-05-01", "2026-09-01", "52")))
      .toMatchObject([{ after: "2026-01-01", by: "2026-09-01" }]);
    // La référence, pas la position : les dates échangées ne font avancer qu'un objet.
    const swapped = structure({ references: [object("node/2", "2026-03-01"), object("node/1", "2026-01-01")], claims: [of("capacite", "52")] });
    expect(changesBetween(pair("2026-01-01", "2026-03-01", "40"), swapped)).toEqual([]);
  });

  it("un objet sans date avant : la première borne est inconnue ; si aucune date connue n'avance, rien", () => {
    expect(changesBetween(pair("2026-01-01", null, "40"), pair("2026-05-01", "2026-06-01", "52")))
      .toMatchObject([{ after: null, by: "2026-06-01" }]);
    expect(changesBetween(pair("2026-01-01", null, "40"), pair("2026-01-01", "2026-06-01", "52"))).toEqual([]);
  });

  it("valeur retirée par la règle sur la nature du lieu : pas un changement", () => {
    const values = (...list: string[]) => list.map((value) => of("nuitee", value));
    const now = at(AFTER, values("payante"), { category: "refuge" });
    expect(changesBetween(at(BEFORE, values("gratuite", "payante"), { category: "cabane" }), now)).toEqual([]);
    expect(changesBetween(at(BEFORE, values("gratuite"), { category: "cabane" }), now)).toHaveLength(1);
  });
});

describe("registre", () => {
  const run = (current: Structure[], previous: Structure[], read = true) => applyRegistry(current, previous, () => read, "2027-02-01");
  const before = at(BEFORE, [of("capacite", "40"), of("eau", "oui")], { id: "r000000000001" });
  const now = at(AFTER, [of("capacite", "52"), of("eau", "oui")]);
  const first = run([now], [before]);

  it("note le changement sur la fiche et le rapporte", () => {
    expect(first.structures[0].history).toMatchObject([{ field: "capacite", from: ["40"], to: ["52"] }]);
    expect(first.recorded).toEqual([{ id: before.id, name: before.name, ...first.structures[0].history![0] }]);
  });

  it("fiche sans changement : pas de clé", () => {
    expect(run([before], [before]).structures[0]).not.toHaveProperty("history");
  });

  it("le même import rejoué n'ajoute rien", () => {
    const again = run([now], first.structures);
    expect(again.structures[0].history).toEqual(first.structures[0].history);
    expect(again.recorded).toEqual([]);
  });

  it("le plus récent d'abord, à dates égales dans l'ordre des champs", () => {
    const next = run([at("2027-06-01", [of("capacite", "60"), of("eau", "non")])], first.structures);
    expect(next.structures[0].history!.map((c) => [c.field, c.by])).toEqual([["capacite", "2027-06-01"], ["eau", "2027-06-01"], ["capacite", AFTER]]);
  });

  it("fiche relue, case non relue ou fiche absente : l'historique reste", () => {
    const kept = first.structures;
    const history = kept[0].history;
    expect(run([now], kept).structures[0].history).toEqual(history);
    expect(run([now], kept, false).structures[0].history).toEqual(history);
    expect(run([], kept, false).structures[0].history).toEqual(history);
    const gone = run([], kept).structures[0];
    expect([gone.missingSince, gone.history]).toEqual(["2027-02-01", history]);
    expect(run([now], [gone]).structures[0].history).toEqual(history);
  });

  it("case non relue : le candidat lu ailleurs est comparé, pas la fiche complétée", () => {
    const two = structure({ id: "r000000000001", references: [object("node/1", BEFORE), object("node/2", BEFORE)], claims: [of("capacite", "40"), of("capacite", "60")] });
    expect(run([now], [two], false).recorded).toEqual([]);
  });
});

const change = (part: Partial<Change> = {}): Change => ({ field: "capacite", source: "osm", from: ["40"], to: ["52"], after: BEFORE, by: AFTER, ...part });
const render = (one: Structure, words = fr, locale: "fr" | "en" | "it" | "es" | "de" = "fr") =>
  renderToStaticMarkup(createElement(TextsProvider, { words, locale }, createElement(StructureSheet, { structure: one, today: "2027-02-01", heading: null })));

describe("sur la fiche", () => {
  it("une ligne « changements » après la confirmation, seulement s'il y en a", () => {
    const rows = (history?: Change[]) => sheet(structure({ history }), TODAY).map((row) => row.row);
    expect(rows([change()]).slice(-3)).toEqual(["confirmation", "changements", "sources"]);
    expect(rows()).not.toContain("changements");
    expect(rows([])).not.toContain("changements");
  });

  it("aucun bloc sans changement", () => {
    expect(render(structure())).not.toContain("Changements");
  });

  it("le champ, les deux valeurs, la source, les dates et la limite", () => {
    const html = render(structure({ history: [change()] }));
    expect(html).toContain("<h3>Changements</h3><p class=\"hint\">La source a remplacé une valeur. Ce peut être une correction : cela ne dit pas que le lieu a changé.</p>");
    expect(html).toContain("<dt>Capacité</dt><dd>Avant : 40 places. Ensuite : 52 places.<small>OpenStreetMap, entre le 3 août 2026 et le 12 janvier 2027</small></dd>");
    expect(html.indexOf("<h3>Dernière confirmation</h3>")).toBeLessThan(html.indexOf("<h3>Changements</h3>"));
  });

  it("première date inconnue, état et valeurs multiples : les mots de la fiche", () => {
    const html = render(structure({ history: [
      change({ field: "ouverture", from: ["ouvert"], to: ["ferme"], after: null }),
      change({ field: "chiens", from: ["admis", "laisse"], to: ["non-admis"] }),
    ] }));
    expect(html).toContain("<dt>Ouverture</dt><dd>Avant : Ouvert. Ensuite : Fermé.<small>OpenStreetMap, au plus tard le 12 janvier 2027</small></dd>");
    expect(html).toContain("<dt>Chiens</dt><dd>Avant : Admis ; Tenus en laisse. Ensuite : Non admis.");
  });

  it.each([
    ["en", en, "Changes", "Before: 40 places. Then: 52 places."],
    ["it", italian, "Modifiche", "Prima: 40 posti. Poi: 52 posti."],
    ["es", es, "Cambios", "Antes: 40 plazas. Después: 52 plazas."],
    ["de", de, "Änderungen", "Vorher: 40 Plätze. Danach: 52 Plätze."],
  ] as const)("%s : les mots du bloc", (locale, words, title, values) => {
    const html = render(structure({ history: [change()] }), words, locale);
    expect(html).toContain(`<h3>${title}</h3>`);
    expect(html).toContain(values);
  });

  it("points.json ne porte pas l'historique", () => {
    expect(JSON.stringify(packPoints([structure({ history: [change()] })]))).toBe(JSON.stringify(packPoints([structure()])));
  });
});

describe("d'un import au suivant", () => {
  const data = (capacity: string, timestamp: string) => ({
    osm3s: { timestamp_osm_base: `${timestamp}T00:00:00Z` },
    elements: [
      { type: "node", id: 1, lat: 45.9, lon: 6.5, timestamp: `${timestamp}T10:00:00Z`, tags: { tourism: "alpine_hut", name: "Refuge d'essai", capacity } },
      { type: "area", id: 1, tags: { "ISO3166-1": "FR" } },
      { type: "node", id: 1 },
    ],
  });

  it("import, fichier de case, fiche", async () => {
    const folder = mkdtempSync(join(tmpdir(), "refuges-"));
    const out = join(folder, "catalogue");
    const run = (capacity: string, day: string) => {
      const catalogue = buildCatalogue({ read: [{ cell: "N45E006", parts: [{ collectedOn: day, data: data(capacity, day) }] }], unread: [], previous: readPrevious(out), contours: [], today: day });
      const cell = cellOf(45.9, 6.5);
      replaceFolder(out, {
        [`${cell}.json`]: JSON.stringify({ cell, structures: catalogue.structures }),
        "index.json": JSON.stringify(catalogue.index),
      });
      return catalogue;
    };
    try {
      const [first] = run("40", "2026-08-03").structures;
      run("52", "2027-01-12");
      run("52", "2027-01-12");
      const served = createCatalogue(async (url) => new Response(readFileSync(join(out, String(url).split("/").at(-1)!), "utf8")));
      const read = await served.structure(first.id, first);
      if (read.status !== "ok") throw new Error(read.status);
      expect(read.structure.history).toEqual([change()]);
      expect(render(read.structure)).toContain("Avant : 40 places. Ensuite : 52 places.");
    } finally {
      rmSync(folder, { recursive: true, force: true });
    }
  });
});
