import { describe, expect, it, vi } from "vitest";
import type { Bra } from "@/features/meteo-avalanches/avalanches/logique/bra";
import type { Bulletin } from "@/features/meteo-avalanches/avalanches/logique/common";
import type { BulletinAnswer } from "@/features/meteo-avalanches/avalanches/donnees/avalanche-server";
import { readTrackTerrain, type TerrainDeps } from "@/features/preparation-sorties/donnees/track-terrain";
import { factsFor } from "@/features/preparation-sorties/logique/dangers/facts";
import { newDraft } from "@/features/preparation-sorties/logique/parcours/draft";
import { placeKey, type PrepPlace } from "@/features/preparation-sorties/logique/parcours/prep";
import { buildReview } from "@/features/preparation-sorties/logique/parcours/review";
import { trackKey, withRelief } from "@/features/preparation-sorties/logique/parcours/terrain";
import { readZones, startSentence, zoneStale, withZones, type ZoneEntry } from "@/features/preparation-sorties/logique/parcours/zones";
import { mergeOutings } from "@/features/preparation-sorties/logique/sortie/merge";
import { readSavedOuting, type SavedOuting } from "@/features/preparation-sorties/logique/sortie/saved";
import type { ParsedGpx } from "@/shared/gpx/types";

/* Traces fictives, contours réels du site (massifs de Météo-France, micro-régions EAWS). */
type At = [number, number];
const gpxOf = (points: At[], elevations?: number[]) =>
  ({ segments: [{ points: points.map(([lat, lon], i) => ({ lat, lon, ele: elevations?.[i] ?? null, time: null })) }], waypoints: [] }) as unknown as ParsedGpx;
const HOUR = 3_600_000;
const day = "2027-01-05";
const noon = Date.parse(`${day}T12:00:00+01:00`);
const world: [number, number][] = [[-5, 40], [20, 40], [20, 50], [-5, 50], [-5, 40]];

const bulletin = (region: string, level: 1 | 2 | 3, patch: Partial<Bulletin> = {}): Bulletin => ({
  id: region, publishedAt: noon - 20 * HOUR, validFrom: noon - 19 * HOUR, validTo: noon + 5 * HOUR, nextUpdate: null, regions: [region],
  ratings: [{ level, word: `mot ${level}`, subdivision: "", period: "all_day" }], problems: [], rings: [[world]], ...patch,
});
const answer = (...bulletins: Bulletin[]): BulletinAnswer => ({ status: "ok", bulletins, receivedAt: 0 });
const failed: BulletinAnswer = { status: "failed" };

const deps = (patch: Partial<TerrainDeps["bulletins"]> = {}): TerrainDeps => ({
  tiles: async () => () => 2000,
  zones: async (list) => list.map(() => []),
  fetcher: async () => new Response(JSON.stringify({ features: [], numberMatched: 0, numberReturned: 0 })),
  inventory: async () => [],
  bulletins: {
    slf: vi.fn(async () => answer()),
    euregio: vi.fn(async () => answer()),
    massifs: vi.fn(async () => []),
    aineva: vi.fn(async () => answer(bulletin("Alpi Retiche fictives", 2))),
    aran: vi.fn(async () => answer()),
    ...patch,
  },
  now: () => noon - 14 * HOUR,
});
const read = (gpx: ParsedGpx, patch?: Partial<TerrainDeps["bulletins"]>, on = day) => {
  const used = deps(patch);
  return readTrackTerrain(gpx, { key: "k", day: on, ign: { enabled: false, url: "" } }, used).then((result) => ({ result, used }));
};

/** De la plaine de Sondrio, hors zone, jusqu'en Lombardie (IT-25). */
const valtellina = gpxOf([[46.15, 9.87], [46.35, 9.9]], [300, 3000]);
/** De la Haute-Tarentaise (massif 6) à la Vanoise (massif 10) : point haut au bout. */
const massifs = gpxOf([[45.6, 6.8], [45.4, 6.8]], [1500, 3200]);
/** De la France au Val d'Aoste. */
const twoCountries = gpxOf([[45.8, 6.8], [45.83, 6.95]], [1500, 3400]);
const french = (id: number, level: 1 | 2 | 3) => ({
  ...bulletin(`Massif ${id}`, level, { id: `bra-${id}` }),
  bra: { massif: `Massif ${id}`, massifId: id, publishedAt: noon - 20 * HOUR, writtenAt: null, validTo: noon + 5 * HOUR, levels: [{ level, where: null, evolution: null }], aspects: [], warning: "" } as unknown as Bra,
});

describe("les zones que la trace traverse", () => {
  it("départ hors zone : la zone traversée plus haut est lue, et la part hors zone dite en longueur", async () => {
    const { result, used } = await read(valtellina);
    expect(used.bulletins.aineva).toHaveBeenCalledWith("IT-25");
    expect(result.zones).toHaveLength(1);
    expect(result.zones![0]).toMatchObject({ service: "aineva", status: "lu", high: true, order: 0, day, track: "k" });
    expect(result.zones![0].extract?.ratings[0]).toMatchObject({ level: 2, word: "mot 2" });
    expect(result.zones![0].extract?.authors).toEqual(["ARPA Lombardia"]);
    const area = result.bulletin!.area!;
    expect(area.startOutside).toBe(true);
    expect(area.uncoveredM).toBeGreaterThan(1000);
    expect(area.uncoveredM + result.zones![0].lengthM).toBeCloseTo(area.totalM, -1);
    expect(startSentence(area, result.zones!)).toBe("Le départ de ta trace est hors des zones de bulletin. Plus haut, elle traverse : AINEVA, Italie, Alpi Retiche fictives. Lis le bulletin de chacune.");
  });

  it("à cheval sur deux massifs d'un même service : une entrée chacun, le point haut d'abord, sans regarder le degré", async () => {
    const { result } = await read(massifs, { massifs: async () => [french(6, 3), french(10, 1)] });
    expect(result.zones!.map((zone) => [zone.service, zone.high])).toEqual([["france", true], ["france", false]]);
    expect(result.zones!.map((zone) => zone.extract?.ratings.length ?? 0)).toEqual([1, 1]);
    expect(result.zones![0].name).toBe("Massif 10");
    expect(result.bulletin!.area).toMatchObject({ startOutside: false, uncoveredM: 0 });
  });

  it("sur deux pays : chaque service est lu pour sa zone", async () => {
    const { result } = await read(twoCountries, { massifs: async () => [french(3, 2)] });
    expect(result.zones!.map((zone) => zone.service)).toEqual(["aineva", "france"]);
    expect(result.zones!.every((zone) => zone.status === "lu")).toBe(true);
  });

  it("source en panne : dite en panne, jamais hors zone", async () => {
    const { result } = await read(valtellina, { aineva: async () => failed });
    expect(result.zones![0]).toMatchObject({ service: "aineva", status: "panne", extract: null, name: "Lombardie" });
    const thrown = await read(valtellina, { aineva: async () => Promise.reject(new Error("réseau")) });
    expect(thrown.result.zones![0].status).toBe("panne");
  });

  it("hors saison ou expiré : la zone reste listée, sans degré", async () => {
    const none = await read(valtellina, { aineva: async () => answer() });
    expect(none.result.zones![0]).toMatchObject({ status: "aucun", extract: null });
    const old = await read(valtellina, { aineva: async () => answer(bulletin("Vieux", 3, { validFrom: 0, validTo: 1 })) });
    expect(old.result.zones![0]).toMatchObject({ status: "expire", extract: null });
  });

  it("deux jours de validité : celui qui couvre la sortie est pris, seul", async () => {
    const before = bulletin("Zone", 1, { validFrom: noon - 40 * HOUR, validTo: noon - 10 * HOUR });
    const covering = bulletin("Zone", 3);
    const { result } = await read(valtellina, { aineva: async () => answer(before, covering) });
    expect(result.zones![0].extract).toMatchObject({ validFrom: covering.validFrom, validTo: covering.validTo });
    expect(result.zones![0].extract!.ratings.map((rating) => rating.level)).toEqual([3]);
  });

  it("un service non branché ne fait pas une zone", async () => {
    const { result } = await read(valtellina, { aineva: undefined });
    expect(result.zones).toEqual([]);
    expect(result.bulletin!.area!.uncoveredM).toBeCloseTo(result.bulletin!.area!.totalM, -1);
  });

  it("sans jour choisi, aucun bulletin n'est demandé", async () => {
    const { result, used } = await read(valtellina, {}, "");
    expect(used.bulletins.aineva).not.toHaveBeenCalled();
    expect(result.zones).toBeNull();
  });
});

const place: PrepPlace = { kind: "gpx", name: "Trace", where: "", lat: 46.15, lng: 9.87, zoom: 12, source: "gpx", url: null };
const main = { fileName: "t.gpx", text: "<gpx>fictive</gpx>", demo: false };
const now = new Date(noon - 14 * HOUR);
const draft = (): SavedOuting => {
  const outing = newDraft(place, now, "s1");
  return { ...outing, main, details: { ...outing.details, date: day } };
};
async function entries(patch?: Partial<TerrainDeps["bulletins"]>, gpx = twoCountries): Promise<ZoneEntry[]> {
  const { result } = await read(gpx, { massifs: async () => [french(3, 2)], ...patch });
  return result.zones!.map((zone) => ({ ...zone, track: trackKey(main.text) }));
}
const stored = (outing: ReturnType<typeof draft>) => readZones(outing.prep?.zones);

describe("zones gardées avec la sortie", () => {
  it("une ancienne sortie s'ouvre comme avant, et les zones se relisent", async () => {
    const old = readSavedOuting(JSON.parse(JSON.stringify(draft())))!;
    expect(old.prep).not.toHaveProperty("zones");
    expect(old.version).toBe(1);
    const kept = withZones(draft(), await entries());
    expect(stored(readSavedOuting(JSON.parse(JSON.stringify(kept)))!)).toEqual(await entries());
  });

  it("écarte une entrée abîmée sans perdre les autres", async () => {
    const [first, second] = await entries();
    expect(readZones({ [first.key]: first, [second.key]: { ...second, lengthM: "loin" }, autre: 3 })).toEqual([first]);
    expect(readZones(undefined)).toEqual([]);
  });

  it("sont anciennes quand la trace ou la date change", async () => {
    const [zone] = await entries();
    expect(zoneStale(zone, draft())).toBe(false);
    expect(zoneStale(zone, { ...draft(), details: { ...draft().details, date: "2027-01-06" } })).toBe(true);
    expect(zoneStale(zone, { ...draft(), main: { ...main, text: "<gpx>autre</gpx>" } })).toBe(true);
  });

  it("une nouvelle lecture remplace, mais une panne n'efface pas ce qui était lu", async () => {
    const kept = withZones(draft(), await entries());
    const down = withZones(kept, await entries({ aineva: async () => failed }));
    expect(stored(down).map((zone) => [zone.service, zone.status])).toEqual([["aineva", "lu"], ["france", "lu"]]);
    const fresh = withZones(kept, await entries({ aineva: async () => answer(bulletin("Autre nom", 3)) }));
    expect(stored(fresh).filter((zone) => zone.service === "aineva")).toHaveLength(1);
  });

  it("se fusionnent entrée par entrée entre deux écrans", async () => {
    const [italy, france] = await entries();
    const base = draft();
    const merged = mergeOutings(base, withZones(base, [italy]), withZones(base, [france]), now.toISOString());
    expect(stored(merged).map((zone) => zone.key).sort()).toEqual([italy.key, france.key].sort());
  });

  it("Relire et les fiches de dangers citent toutes les zones, et disent les anciennes", async () => {
    const kept = withZones(draft(), await entries());
    const review = buildReview(kept, now);
    expect(review.bulletins.zones!.map((zone) => zone.entry.service)).toEqual(["aineva", "france"]);
    expect(review.bulletins.zones!.every((zone) => !zone.stale)).toBe(true);
    const say = factsFor("plaque", kept, { now: now.getTime(), track: null }).map((fact) => fact.text).join(" ");
    expect(say).toContain("Alpi Retiche fictives");
    expect(say).toContain("Massif 3");
    expect(say).not.toContain("Aucun bulletin");

    const moved = { ...kept, details: { ...kept.details, date: "2027-01-06" } };
    expect(buildReview(moved, now).bulletins.zones!.every((zone) => zone.stale)).toBe(true);
    expect(buildReview(moved, now).toCheck.map((line) => line.id)).toContain("zones-anciennes");
    expect(factsFor("plaque", moved, { now: now.getTime(), track: null }).map((fact) => fact.text).join(" ")).toContain("autre trace ou un autre jour");
  });

  it("sans trace, rien ne change : seul le bulletin du lieu compte", async () => {
    const kept = { ...withZones(draft(), await entries()), main: null };
    expect(buildReview(kept, now).bulletins.zones).toBeUndefined();
    expect(factsFor("plaque", kept, { now: now.getTime(), track: null }).map((fact) => fact.text).join(" ")).not.toContain("Alpi Retiche");
    expect(placeKey(place)).toBe("46.1500,9.8700");
  });

  it("le terrain gardé ne porte pas les zones en double", async () => {
    const { result } = await read(valtellina);
    const { zones, ...relief } = result;
    const kept = withRelief(draft(), { ...relief, track: trackKey(main.text) });
    expect(zones).toHaveLength(1);
    expect(kept.prep!.relief).not.toHaveProperty("zones");
  });
});

describe("AINEVA et le Val d’Aran face à la pente", () => {
  const SOURCE = "AINEVA (ARPA Lombardia, CC BY 4.0)";

  it("le bulletin demandé est croisé, avec son attribution", async () => {
    const { result } = await read(valtellina);
    expect(result.bulletin?.used.map((used) => used.source)).toEqual([SOURCE]);
  });

  it("un bulletin qui ne couvre pas le jour est dit hors validité", async () => {
    const { result } = await read(valtellina, { aineva: async () => answer(bulletin("Vieux", 3, { validFrom: 0, validTo: 1 })) });
    expect(result.bulletin?.used).toEqual([]);
    expect(result.bulletin?.outside).toEqual([{ source: SOURCE, validFrom: 0, validTo: 1 }]);
  });

  it("le Val d’Aran est croisé de même", async () => {
    const { result } = await read(gpxOf([[42.7, 0.8], [42.71, 0.8]], [1800, 2100]), { aran: async () => answer(bulletin("Aran fictif", 2)) });
    expect(result.bulletin?.used.map((used) => used.source)).toEqual(["Val d’Aran (Lauegi, Conselh Generau d’Aran, CC BY 4.0)"]);
  });

  it("sur la crête, un point d'un massif français n'est pas comparé au bulletin italien", async () => {
    const piedmont = bulletin("Piémont fictif", 2, { problems: [{ label: "Neige soufflée", period: "all_day", elevation: null, aspects: ["O"], text: "" }] });
    const { result } = await read(gpxOf([[44.2, 7.176], [44.2, 7.26]], [2500, 2000]), { aineva: async () => answer(piedmont) });
    expect(result.bulletin?.used.map((used) => used.source)).toEqual(["AINEVA (ARPA Piemonte, CC BY 4.0)"]);
    expect(result.bulletin?.uncompared[0]?.fromM).toBe(0);
    expect(result.bulletin!.uncomparedM).toBeLessThan(6000);
  });
});
