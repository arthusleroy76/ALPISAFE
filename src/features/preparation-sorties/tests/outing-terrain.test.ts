import { describe, expect, it } from "vitest";
import { newDraft } from "@/features/preparation-sorties/logique/parcours/draft";
import { readPrep, type PrepPlace } from "@/features/preparation-sorties/logique/parcours/prep";
import { buildReview } from "@/features/preparation-sorties/logique/parcours/review";
import { readRelief, trackKey, withRelief, type BulletinPart, type TrackTerrain } from "@/features/preparation-sorties/logique/parcours/terrain";
import { mergeOutings } from "@/features/preparation-sorties/logique/sortie/merge";
import { readSavedOuting, type SavedOuting } from "@/features/preparation-sorties/logique/sortie/saved";

const place: PrepPlace = { kind: "gpx", name: "Trace fictive", where: "", lat: 45.9, lng: 6.9, zoom: 12, source: "gpx", url: null };
const now = new Date(2026, 11, 23, 15, 0);
const main = { fileName: "f.gpx", text: "<gpx>un</gpx>", demo: false };
const draft = () => ({ ...newDraft(place, now, "s1"), main });
const glaciersOf = (patch: Partial<TrackTerrain["glaciers"]> = {}): TrackTerrain["glaciers"] => ({
  asked: ["ign"], failed: [], truncated: false, border: [], uncovered: [], uncoveredM: 0, uncoveredTotal: 0, crossed: [], crossedTotal: 0, ...patch,
});
const bulletinOf = (patch: Partial<BulletinPart> = {}): BulletinPart => ({
  day: "2027-01-05", status: "ok", used: [], portions: [], portionsTotal: 0, uncompared: [], uncomparedM: 0, uncomparedTotal: 0,
  outside: [], silent: [], altitudeMissing: false, treeline: false, ...patch,
});
const dated = () => ({ ...draft(), details: { ...draft().details, date: "2027-01-05" } });
const relief = (patch: Partial<TrackTerrain> = {}): TrackTerrain => ({
  track: trackKey(main.text),
  readAt: now.getTime(),
  slopes: { status: "ok", stepM: 20, resolutionM: 13, unreadM: 0, total: 1, steepM: 200, portions: [{ fromM: 200, toM: 400, lowM: 2100, highM: 2200, maxSlope: 37, aspects: ["N"] }] },
  glaciers: glaciersOf({ crossed: [{ fromM: 500, toM: 900, name: "Glacier fictif", source: "ign", year: 2024 }], crossedTotal: 1 }),
  bulletin: null,
  ...patch,
});
const text = (outing: SavedOuting) => {
  const review = buildReview(outing, now);
  return [...review.toCheck, ...review.filled, ...review.notes].filter((line) => line.id === "relief").map((line) => `${line.text} ${line.detail ?? ""}`).join(" ");
};

describe("terrain de la trace gardé avec la sortie", () => {
  it("se relit tel quel, et une ancienne sortie s'ouvre sans le champ", () => {
    const outing = withRelief(draft(), relief());
    expect(readRelief(readSavedOuting(JSON.parse(JSON.stringify(outing)))?.prep?.relief)).toEqual(relief());
    const old = readSavedOuting(JSON.parse(JSON.stringify(draft())))!;
    expect(old.prep && "relief" in old.prep).toBe(false);
    expect(old.version).toBe(1);
  });

  it("écarte ce qui est abîmé", () => {
    for (const bad of [null, 3, {}, { track: "a" }, { ...relief(), readAt: "hier" }]) expect(readRelief(readPrep({ relief: bad })?.relief)).toBeUndefined();
    const read = readRelief({ ...relief(), slopes: { status: "ok", stepM: 20, resolutionM: 13, unreadM: 0, portions: [null, { fromM: "x" }] }, glaciers: { asked: ["mars"], crossed: [{}] } });
    expect(read?.slopes).toMatchObject({ portions: [] });
    expect(read?.glaciers).toMatchObject({ asked: [], crossed: [] });
  });

  it("n'est pas écrit si la trace a changé pendant la lecture", () => {
    expect(withRelief({ ...draft(), main: { ...main, text: "autre" } }, relief()).prep?.relief).toBeUndefined();
  });

  it("survit à une écriture d'un autre écran", () => {
    const base = draft();
    const mine = { ...base, title: "Renommée" };
    const stored = withRelief(base, relief());
    expect(mergeOutings(base, mine, stored, now.toISOString()).prep?.relief).toEqual(relief());
    expect(mergeOutings(base, stored, mine, now.toISOString()).prep?.relief).toEqual(relief());
  });

  it("est résumé dans Relire, avec ses limites", () => {
    const line = text(withRelief(draft(), relief()));
    expect(line).toContain("1 portion à 30° ou plus");
    expect(line).toContain("200\u00a0m");
    expect(line).toContain("Une avalanche peut venir de plus haut.");
    expect(line).toContain("Glacier fictif");
    expect(line).toContain("crevasses");
  });

  it("sans point raide, ne parle que de ce qui est sous la trace", () => {
    const slopes = { status: "ok" as const, stepM: 20, resolutionM: 13, unreadM: 0, total: 0, steepM: 0, portions: [] };
    const line = text(withRelief(draft(), relief({ slopes, glaciers: glaciersOf() })));
    expect(line).toContain("IGN, BD TOPO®");
    expect(line).toContain("Aucun point à 30° ou plus relevé sous la trace. Le calcul ne regarde pas au-dessus.");
    expect(line).not.toMatch(/pas de glacier/i);
  });

  it("périmé quand la trace change : Relire le dit sans redonner les chiffres", () => {
    const stale = { ...withRelief(draft(), relief()), main: { ...main, text: "autre" } };
    const line = text(stale);
    expect(line).toContain("trace a changé");
    expect(line).not.toContain("30°");
  });

  it("une source en échec ou hors zone n'est jamais « aucun glacier »", () => {
    const glaciers = glaciersOf({ failed: ["ign"], uncovered: [{ fromM: 0, toM: 2000 }], uncoveredM: 2000, uncoveredTotal: 1 });
    const line = text(withRelief(draft(), relief({ glaciers, slopes: { status: "failed" } })));
    expect(line).not.toMatch(/aucun (contour|glacier)/i);
    expect(line).toContain("pas lus");
    expect(line).toContain("non disponibles");
    expect(line).toContain("Pentes non lues");
  });

  const slopesPartial = { status: "ok" as const, stepM: 20, resolutionM: 13, unreadM: 2970, total: 0, steepM: 0, portions: [] };

  it("relief presque entièrement manquant : le manque d'abord, la phrase limitée à la partie lue", () => {
    const line = text(withRelief(draft(), relief({ slopes: slopesPartial })));
    expect(line.indexOf("n’ont pas été lus")).toBeGreaterThan(-1);
    expect(line.indexOf("n’ont pas été lus")).toBeLessThan(line.indexOf("Aucun point à 30°"));
    expect(line).toContain("sur la partie lue");
  });

  it("dit les bulletins sans réponse, hors validité, absents, illisibles et les secteurs non comparés", () => {
    const say = (patch: Partial<BulletinPart>) => text(withRelief(dated(), relief({ bulletin: bulletinOf(patch) })));
    expect(say({ silent: ["SLF (Suisse)"] })).toContain("Sans réponse : SLF (Suisse)");
    expect(say({ status: "no-bulletin" })).toContain("n’est pas une absence de danger");
    expect(say({ status: "unreadable" })).toContain("pas de croisement");
    expect(say({ outside: [{ source: "SLF (Suisse)", validFrom: 0, validTo: 1 }] })).toContain("ne couvrant pas ce jour");
    expect(say({ uncomparedM: 1500, uncomparedTotal: 1 })).toContain("Non comparé au bulletin sur 1,5\u00a0km");
    expect(say({ treeline: true })).toContain("limite de la forêt");
  });

  it("une lecture sans date, puis une date notée : demande de relire", () => {
    expect(text(withRelief(dated(), relief()))).toContain("relis le terrain");
  });

  it("frontière : nomme le pays voisin, sans dire non disponibles", () => {
    const line = text(withRelief(draft(), relief({ glaciers: glaciersOf({ border: ["Italie"] }) })));
    expect(line).toContain("si ta trace passe en Italie");
    expect(line).not.toContain("non disponibles");
  });

  it("jamais « 0 m » de contours manquants", () => {
    const line = text(withRelief(draft(), relief({ glaciers: glaciersOf({ uncovered: [{ fromM: 5, toM: 5 }], uncoveredM: 0, uncoveredTotal: 1 }) })));
    expect(line).not.toContain("sur 0");
  });

  it("une lecture en échec ou partielle va dans « à vérifier »", () => {
    for (const patch of [{ glaciers: glaciersOf({ failed: ["ign"] }) }, { slopes: { status: "failed" as const } }, { slopes: slopesPartial }, { bulletin: bulletinOf({ silent: ["SLF (Suisse)"] }) }]) {
      const review = buildReview(withRelief(dated(), relief(patch)), now);
      expect(review.toCheck.map((l) => l.id)).toContain("relief");
      expect(review.filled.map((l) => l.id)).not.toContain("relief");
    }
  });

  it("la lecture la plus ancienne n'écrase pas la plus récente", () => {
    const recent = withRelief(draft(), relief({ readAt: 2000 }));
    expect(readRelief(withRelief(recent, relief({ readAt: 1000 })).prep?.relief)?.readAt).toBe(2000);
    expect(readRelief(withRelief(recent, relief({ readAt: 3000 })).prep?.relief)?.readAt).toBe(3000);
  });

  it("au-delà de 200, le total gardé est relu et la coupe reste connue", () => {
    const crossed = Array.from({ length: 250 }, (_, i) => ({ fromM: i, toM: i + 1, name: "", source: "ign" as const, year: 2024 }));
    const read = readRelief(relief({ glaciers: glaciersOf({ crossed }) }));
    expect(read?.glaciers.crossed).toHaveLength(200);
    expect(read?.glaciers.crossedTotal).toBe(250);
  });
});
