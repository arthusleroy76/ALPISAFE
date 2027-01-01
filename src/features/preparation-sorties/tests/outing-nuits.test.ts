import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { changedSinceDecision, decide } from "@/features/preparation-sorties/logique/parcours/decision-finale";
import { newDraft, checkStep, withContent, withDays, withOutcome } from "@/features/preparation-sorties/logique/parcours/draft";
import { drawingLosses } from "@/features/preparation-sorties/logique/parcours/drawing";
import { horaireLines } from "@/features/preparation-sorties/logique/parcours/horaire";
import { withDayStart, withDeparture, withNight, withoutPoint } from "@/features/preparation-sorties/logique/parcours/nuits";
import { departure, shownStarts } from "@/features/preparation-sorties/logique/sortie/departs";
import { mergeOutings } from "@/features/preparation-sorties/logique/sortie/merge";
import { readSavedOuting, type SavedOuting } from "@/features/preparation-sorties/logique/sortie/saved";
import { sheetFromSaved } from "@/features/preparation-sorties/logique/sortie/sheet-from-saved";

const GPX = readFileSync("tests/fixtures/montee-fictive.gpx", "utf8");
const AT = "2026-12-31T08:00:00.000Z";

function outing(more: Partial<SavedOuting> = {}, days = "3"): SavedOuting {
  const draft = newDraft({ kind: "gpx", name: "Fictive", where: "", lat: 45, lng: 6, zoom: 12, source: "gpx", url: null }, new Date(AT), "n1");
  return {
    ...draft,
    main: { fileName: "montee.gpx", text: GPX, demo: false },
    timing: { ...draft.timing, start: "07:00" },
    details: { ...draft.details, days, date: "2027-01-05" },
    checkpoints: [{ id: "ajout-1", index: 1, name: "Cabane fictive", origin: "ajout" }, { id: "ajout-2", index: 2, name: "Col fictif", origin: "ajout" }],
    ...more,
  };
}
const noted = (more: Partial<SavedOuting> = {}) => withContent(outing(more), "repli", { prep: { triggers: "Vent" } });
const checkedRepli = (current: SavedOuting) => checkStep(current, "repli", Date.parse(AT));

describe("départ du jour 1 : une seule heure", () => {
  const old = outing({ dayStarts: ["05:30", "08:00"] });

  it("montre celle que le programme utilise, sans rien réécrire", () => {
    expect(departure(old)).toBe("05:30");
    expect(shownStarts(old)).toEqual(["05:30", "08:00"]);
    expect(shownStarts(outing({ dayStarts: [] }))).toEqual(["07:00"]);
    expect(old.timing.start).toBe("07:00");
    expect(departure(outing({ dayStarts: ["05:30"] }, "1"))).toBe("07:00");
  });

  it("l'écrire met les deux champs d'accord", () => {
    for (const next of [withDeparture(old, "06:15"), withDayStart(old, 0, "06:15")]) {
      expect([next.timing.start, next.dayStarts]).toEqual(["06:15", ["06:15", "08:00"]]);
    }
    const emptied = withDeparture(old, "");
    expect([departure(emptied), emptied.timing.start, emptied.dayStarts[0]]).toEqual(["", "", ""]);
  });

  it("un jour seul : pas d'heure de jour inventée, une ancienne suit", () => {
    expect(withDeparture(outing({}, "1"), "06:00").dayStarts).toEqual([]);
    expect(withDeparture(outing({ dayStarts: ["05:30"] }, "1"), "06:00").dayStarts).toEqual(["06:00"]);
  });

  it("la seule heure du jour 1 n'est pas annoncée comme un départ des jours suivants au redessin", () => {
    const losses = (current: SavedOuting) => drawingLosses(current).includes("les heures de départ des jours suivants");
    expect(losses(withDeparture(outing(), "06:00"))).toBe(false);
    expect(losses(withDayStart(outing(), 1, "06:00"))).toBe(true);
    expect(losses(outing({ dayStarts: ["05:30"] }))).toBe(true);
  });

  it("la fiche hors ligne note le même départ du jour 1", () => {
    const sheet = sheetFromSaved(outing({ nights: ["ajout-1", "ajout-2"] }), { includeNames: false });
    expect(sheet.status === "ok" && sheet.html).toContain("<td>7 h 00</td>");
  });
});

describe("nuits", () => {
  it("se cochent au plus « jours moins un », et les jours réduits puis remis ne perdent rien", () => {
    let current = withNight(withNight(outing(), "ajout-1"), "ajout-2");
    current = withDayStart(current, 2, "08:00");
    const back = withDays(withDays(current, "1"), "3");
    expect([back.nights, back.dayStarts]).toEqual([["ajout-1", "ajout-2"], current.dayStarts]);
    expect(withNight(withDays(current, "2"), "ajout-1").nights).toEqual(["ajout-2"]);
  });

  it("relit des nuits abîmées sans en inventer", () => {
    const read = readSavedOuting({ ...outing(), nights: ["ajout-2", "parti", 4, "ajout-2"], dayStarts: ["25:00", 3, "08:00"] })!;
    expect([read.nights, read.dayStarts]).toEqual([["ajout-2"], ["", "", "08:00"]]);
  });

  it("retirer le point retire la nuit", () => {
    expect(withoutPoint(outing({ nights: ["ajout-1"] }), "ajout-1").nights).toEqual([]);
  });
});

describe("coche Repli et décision finale", () => {
  const gestures: [string, (current: SavedOuting) => SavedOuting][] = [
    ["une nuit", (current) => withNight(current, "ajout-2")],
    ["le départ d'un autre jour", (current) => withDayStart(current, 1, "08:00")],
    ["le départ du jour 1", (current) => withDeparture(current, "06:00")],
    ["le point qui porte une nuit", (current) => withoutPoint(current, "ajout-1")],
  ];
  const ready = () => decide(checkedRepli(noted({ nights: ["ajout-1"] })), "maintenue", Date.parse(AT));

  it.each(gestures)("changer %s fait tomber la coche et redemande la décision", (_, gesture) => {
    const next = gesture(ready());
    expect(next.prep!.checked.repli).toBeUndefined();
    expect(changedSinceDecision(next)).toBe(true);
  });

  it("un point sans nuit retiré ne touche à rien", () => {
    const next = withoutPoint(ready(), "ajout-2");
    expect(next.prep!.checked.repli).toBe(Date.parse(AT));
    expect(changedSinceDecision(next)).toBe(false);
  });
});

describe("Relire sur plusieurs jours", () => {
  const lines = (current: SavedOuting) => horaireLines(current).map((line) => `${line.id} | ${line.text}`);

  it("une ligne par jour quand les nuits découpent la trace", () => {
    const found = lines(outing({ nights: ["ajout-1", "ajout-2"], dayStarts: ["", "08:00"] }));
    expect(found).toContainEqual(expect.stringMatching(/^jour-1 \| De .+ à Cabane fictive\. Départ 7\sh\s00\. Arrivée estimée : .+\.$/));
    expect(found).toContainEqual(expect.stringMatching(/^jour-2 \| De Cabane fictive à Col fictif\. Départ 8\sh\s00\./));
    expect(found).toContainEqual(expect.stringMatching(/^jour-3 \| .+Départ non noté : arrivée non estimée\.$/));
    expect(found).toContainEqual(expect.stringMatching(/^calcul \| Chaque journée est comptée à part/));
    expect(found.join()).not.toContain("arrivee |");
  });

  it("une vitesse à corriger se dit sur chaque jour parti", () => {
    const current = outing({ nights: ["ajout-1", "ajout-2"] });
    const wrong = { ...current, timing: { ...current.timing, pace: { ...current.timing.pace, ascentMH: "1" } } };
    expect(lines(wrong)).toContainEqual(expect.stringMatching(/^jour-1 \| .+Départ 7\sh\s00\. Horaire non calculé : /));
  });

  it("sinon dit ce qui manque, sans durée d'un bout à l'autre", () => {
    expect(lines(outing({ nights: ["ajout-1"] }))).toContainEqual("arrivee | Sortie de 3 jours, nuits notées : 1 sur 2. Arrivées non estimées : revois-les à l’étape Repli.");
    expect(lines(outing({ nights: ["ajout-1", "ajout-2"] }, "2"))).toContainEqual("arrivee | Sortie de 2 jours, nuits notées : 2 sur 1. Arrivées non estimées : revois-les à l’étape Repli.");
  });

  it("dit que les heures limites ne sont pas comparées", () => {
    const current = outing({ nights: ["ajout-1", "ajout-2"], planB: { note: "", limit: "14:00", checkpoint: "ajout-1" } });
    expect(lines(current)).toContainEqual("limites | Sur plusieurs jours, les heures limites ne sont pas comparées à l’horaire.");
  });
});

describe("deux fenêtres", () => {
  const merge = (base: SavedOuting, mine: SavedOuting, stored: SavedOuting) => mergeOutings(base, mine, stored, AT);

  it("une nuit cochée ici, une note écrite là : les deux restent", () => {
    const base = noted();
    const merged = merge(base, withNight(base, "ajout-1"), withContent(base, "repli", { prep: { triggers: "Brouillard" } }));
    expect([merged.nights, merged.prep!.triggers]).toEqual([["ajout-1"], "Brouillard"]);
  });

  it("une nuit cochée ici, son point retiré là : pas de nuit sans point", () => {
    const base = noted();
    for (const merged of [merge(base, withNight(base, "ajout-1"), withoutPoint(base, "ajout-1")), merge(base, withoutPoint(base, "ajout-1"), withNight(base, "ajout-1"))]) {
      expect([merged.nights, merged.checkpoints.map((point) => point.id)]).toEqual([[], ["ajout-2"]]);
    }
  });

  it("le départ changé ici, celui du jour 2 là : les deux restent, et le jour 1 reste d'accord", () => {
    const base = outing({ dayStarts: ["07:00"] });
    const [here, there] = [withDeparture(base, "05:00"), withDayStart(base, 1, "09:00")];
    for (const merged of [merge(base, here, there), merge(base, there, here)]) {
      expect([merged.timing.start, merged.dayStarts]).toEqual(["05:00", ["05:00", "09:00"]]);
    }
  });
});

describe("deux fenêtres : décision, coche et départs", () => {
  const merge = (base: SavedOuting, mine: SavedOuting, stored: SavedOuting) => mergeOutings(base, mine, stored, AT);
  const AFTER = Date.parse(AT) + 1000;
  const decided = () => decide(noted(), "maintenue", Date.parse(AT));
  const adapt = (current: SavedOuting) => {
    const next = decide(current, "a-adapter", AFTER);
    return { ...next, prep: { ...next.prep!, decision: { ...next.prep!.decision!, change: "Partir plus tôt" } } };
  };

  it("une fenêtre périmée qui coche une nuit n'écrase ni le choix ni ce que je change", () => {
    const base = decided();
    const merged = merge(base, withNight(base, "ajout-1"), adapt(base));
    expect(merged.prep!.decision).toMatchObject({ choice: "a-adapter", change: "Partir plus tôt", at: AFTER, seen: "" });
  });

  it("une décision retirée par un report ne revient pas", () => {
    const base = decided();
    const merged = merge(base, withNight(base, "ajout-1"), withOutcome(base, "no-date"));
    expect(merged.prep!.decision).toBeUndefined();
    expect(merged.status).toBe("reportee");
  });

  it("quand seul cet écran a changé, sa décision reste", () => {
    const base = decided();
    const merged = merge(base, withNight(base, "ajout-1"), withContent(base, "repli", { prep: { triggers: "Brouillard" } }));
    expect(merged.prep!.decision).toMatchObject({ choice: "maintenue", seen: "" });
  });

  it("des départs notés sur deux écrans depuis une liste vide restent tous les deux", () => {
    const base = outing({ dayStarts: [] });
    const merged = merge(base, withDayStart(base, 2, "09:00"), withDayStart(base, 1, "08:00"));
    expect(merged.dayStarts).toEqual(["", "08:00", "09:00"]);
  });

  it("valider ou décider sans avoir vu la nuit de l'autre écran ne tient pas", () => {
    const base = noted();
    const ready = adapt(checkedRepli(base));
    for (const merged of [merge(base, withNight(base, "ajout-1"), ready), merge(base, ready, withNight(base, "ajout-1")), merge(base, ready, withDayStart(base, 1, "08:00"))]) {
      expect(merged.prep!.checked.repli).toBeUndefined();
      expect(merged.prep!.checkedFor.repli).toBeUndefined();
      expect(changedSinceDecision(merged)).toBe(true);
    }
  });

  it("une coche posée après la nuit reste", () => {
    const base = withNight(noted(), "ajout-1");
    const merged = merge(base, adapt(checkedRepli(base)), withContent(base, "repli", { prep: { triggers: "Brouillard" } }));
    const same = merge(base, adapt(checkedRepli(base)), { ...base, title: "Renommée" });
    expect(same.prep!.checked.repli).toBe(Date.parse(AT));
    expect(changedSinceDecision(same)).toBe(false);
    expect(merged.nights).toEqual(["ajout-1"]);
  });
});

describe("fiche : la trace découpée par jour, ou rien par journée", () => {
  const sheet = (more: Partial<SavedOuting>, days = "3") => {
    const found = sheetFromSaved(outing(more, days), { includeNames: false });
    if (found.status !== "ok") throw new Error("fiche illisible");
    return found.html;
  };

  it.each([
    ["aucune nuit", [], "3", "0 sur 2"],
    ["nuits partielles", ["ajout-1"], "3", "1 sur 2"],
    ["trop de nuits", ["ajout-1", "ajout-2"], "2", "2 sur 1"],
  ])("%s : ni tableau, ni heure par jour", (_, nights, days, count) => {
    const html = sheet({ nights }, days);
    expect(html).toContain(`Sortie de ${days} jours, nuits notées : ${count}. La trace n’est pas découpée par jour : ni durée ni arrivée par journée.`);
    expect(html).not.toContain("Départ noté");
    expect(html).not.toContain("Chaque journée est comptée");
    expect(html).not.toContain("sont calculées");
  });

  it("le compte juste : une ligne par jour", () => {
    const html = sheet({ nights: ["ajout-1", "ajout-2"] });
    expect(html).toContain("Départ noté");
    expect(html).toContain("la fatigue, le poids du sac");
    expect(html).toContain('<table class="days">');
    expect(html).not.toContain("n’est pas découpée");
  });

  it("une heure limite sur plusieurs jours est dite non comparée, pas sur un jour", () => {
    const planB = { note: "", limit: "14:00", checkpoint: "" };
    const said = "Sur plusieurs jours, les heures limites ne sont pas comparées à l’horaire.";
    expect(sheet({ planB })).toContain(said);
    expect(sheet({ planB }, "1")).not.toContain(said);
    expect(sheet({})).not.toContain(said);
  });
});

describe("Relire : heure limite seule, et heures d'un seul tenant", () => {
  const planB = { note: "", limit: "14:00", checkpoint: "" };

  it("la dit non comparée sans point de demi-tour, sur plusieurs jours seulement", () => {
    const ids = (current: SavedOuting) => horaireLines(current).map((line) => line.id);
    expect(ids(outing({ planB }))).toContain("limites");
    expect(ids(outing({ planB }, "1"))).not.toContain("limites");
  });

  it("ne coupe pas « 7 h 00 » entre deux lignes", () => {
    const line = horaireLines(outing({ nights: ["ajout-1", "ajout-2"] })).find((item) => item.id === "jour-1")!;
    expect(line.text).toContain("7\u00a0h\u00a000");
  });
});

describe("coche Organisation et ancienne sortie", () => {
  it("tombe quand le départ affiché change sans que celui du parcours bouge", () => {
    const old = checkStep(withContent(outing({ dayStarts: ["05:30"] }), "organisation", { prep: { access: "Car" } }), "organisation", Date.parse(AT));
    expect(old.prep!.checked.organisation).toBeDefined();
    expect(withDeparture(old, "07:00").prep!.checked.organisation).toBeUndefined();
  });

  // Empreintes calculées avec le code de `origin/main` (e4dd9b26) sur cette même sortie.
  it("une sortie enregistrée par le code d'avant s'ouvre avec sa coche et sa décision", () => {
    const at = Date.parse(AT);
    const stored = {
      ...outing({ checkpoints: [{ id: "ajout-1", index: 1, name: "Cabane fictive", origin: "ajout" }], nights: ["ajout-1"], dayStarts: ["05:30"] }),
    };
    stored.prep = {
      ...stored.prep!, triggers: "Vent",
      basis: { repli: { place: "45.0000,6.0000", placeName: "Fictive", when: "2027-01-05", days: "3", track: "xg97kp" } },
      checked: { repli: at }, checkedFor: { repli: "jb7th7b" },
      decision: { choice: "maintenue", at, change: "", step: null, seen: "1rhk0jq" },
    };
    const read = readSavedOuting(JSON.parse(JSON.stringify(stored)))!;
    const merged = mergeOutings(read, withContent(read, "lieu", {}), { ...read, title: "Ailleurs" }, AT);
    for (const current of [read, merged]) {
      expect(current.prep!.checked.repli).toBe(at);
      expect(changedSinceDecision(current)).toBe(false);
    }
  });
});
