import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { Zones } from "@/features/preparation-sorties/composants/relecture/ReviewBulletins";
import { TopValues } from "@/features/preparation-sorties/composants/relecture/TopValues";
import { buildSynthesis, type SynthesisInput } from "@/features/preparation-sorties/logique/sortie/synthesis";
import type { LevelHour, LevelsForecast, Level } from "@/features/meteo-avalanches/meteo/logique/levels";
import { readTrackTerrain, type TerrainDeps } from "@/features/preparation-sorties/donnees/track-terrain";
import { factsFor } from "@/features/preparation-sorties/logique/dangers/facts";
import { changedSinceDecision, decide } from "@/features/preparation-sorties/logique/parcours/decision-finale";
import { newDraft } from "@/features/preparation-sorties/logique/parcours/draft";
import { highPassage } from "@/features/preparation-sorties/logique/parcours/high-passage";
import { placeKey, type PrepPlace } from "@/features/preparation-sorties/logique/parcours/prep";
import { buildReview } from "@/features/preparation-sorties/logique/parcours/review";
import { trackKey } from "@/features/preparation-sorties/logique/parcours/terrain";
import { dayParts, readTop, topStale, withTopRead, type TopRead } from "@/features/preparation-sorties/logique/parcours/weather-top";
import { summarizeTop } from "@/features/preparation-sorties/logique/parcours/weather-top-values";
import { zoneShare, zoneStanding, type ZoneEntry } from "@/features/preparation-sorties/logique/parcours/zones";
import type { SavedOuting } from "@/features/preparation-sorties/logique/sortie/saved";
import type { ParsedGpx } from "@/shared/gpx/types";
import { frDangers } from "@/shared/i18n/fr-dangers";

const HOUR = 3_600_000;
const day = "2027-01-05";
const noon = Date.parse(`${day}T12:00:00+01:00`);
const now = new Date(noon - 14 * HOUR);
const place: PrepPlace = { kind: "gpx", name: "Arolla", where: "", lat: 46.02, lng: 7.48, zoom: 12, source: "gpx", url: null };
const climb = { fileName: "t.gpx", demo: false, text: `<?xml version="1.0"?><gpx version="1.1" creator="test"><trk><trkseg>${[1800, 2500, 3336].map((ele, i) => `<trkpt lat="${46 + i * 0.009}" lon="7.4"><ele>${ele}</ele></trkpt>`).join("")}</trkseg></trk></gpx>` };
const draft = (patch: Partial<SavedOuting["details"]> = {}): SavedOuting => {
  const outing = newDraft(place, now, "s1");
  return { ...outing, main: climb, details: { ...outing.details, date: day, ...patch } };
};

const extract = (patch = {}) => ({
  service: "slf" as const, zone: "Arolla", authors: [], place: "46.0000,7.4000", readAt: noon - 15 * HOUR, publishedAt: noon - 20 * HOUR,
  validFrom: noon - 19 * HOUR, validTo: noon + 5 * HOUR,
  ratings: [{ level: 3 as const, word: "marqué", subdivision: "", elevation: null, period: "all_day" as const, evolution: null }],
  problems: [{ label: "Neige ancienne (couches fragiles persistantes)", period: "all_day" as const, elevation: "au-dessus de 2200 m", aspects: ["N", "NE"] }],
  aspects: [], warning: "", ...patch,
});
const zone = (patch: Partial<ZoneEntry> = {}): ZoneEntry => ({
  key: "slf/a", service: "slf", name: "Arolla", order: 0, track: trackKey(climb.text), day, readAt: noon - 15 * HOUR,
  lengthM: 4000, totalM: 17_300, high: true, status: "lu", extract: extract(), ...patch,
});
const zoned = (entry: ZoneEntry, outing = draft()): SavedOuting => ({ ...outing, prep: { ...outing.prep!, zones: { [entry.key]: entry } } });

const levels: Level[] = [{ role: "low", lat: 46, lng: 7.4, elevation: 1800 }, { role: "high", lat: 46.02, lng: 7.4, elevation: 3336 }];
const empty: LevelHour = { temperature: null, wind: null, gusts: null, precipitation: null, snowfall: null, freezing: null, snowDepth: null, cloud: null, code: null, cape: null };
const times = Array.from({ length: 24 * 5 }, (_, i) => Date.parse("2027-01-04T00:00:00+01:00") / 1000 + i * 3600);
const forecast = (gusts: number | null = 62): LevelsForecast => ({
  timezone: "Europe/Zurich", times,
  levels: levels.map((level) => ({ level, cell: level, hours: times.map(() => ({ ...empty, temperature: -10, wind: 20, gusts })) })),
});
const topRead = (outing: SavedOuting, gusts: number | null = 62): TopRead => ({
  askedAt: now.getTime(), place: placeKey(place), track: trackKey(climb.text), day,
  values: summarizeTop(forecast(gusts), day, outing.timing.start, highPassage(outing), Number(outing.details.days || 1))!,
});
const say = (danger: "plaque" | "corniche", outing: SavedOuting, top?: TopRead) =>
  factsFor(danger, outing, { now: now.getTime(), track: null, top }).map((fact) => fact.text).join(" ");

describe("fiche Avalanche de plaque et corniche", () => {
  it("chaque zone donne ses problèmes publiés, avec altitudes et orientations", () => {
    expect(say("plaque", zoned(zone()))).toContain("Neige ancienne (couches fragiles persistantes), au-dessus de 2200 m, orientations N, NE");
  });

  it("les rafales sont celles du point haut quand elles sont lues", () => {
    for (const danger of ["plaque", "corniche"] as const) {
      expect(say(danger, draft(), topRead(draft()))).toMatch(/au point haut \(3\s336 m\).*62 km\/h/);
    }
    // Non fournies au point haut : la prévision du lieu reste.
    expect(say("corniche", draft(), topRead(draft(), null))).not.toContain("au point haut");
    expect(say("corniche", draft())).toContain(frDangers.fact.notSpotted);
  });
});

describe("Relire, « À vérifier »", () => {
  const lines = (outing: SavedOuting) => buildReview(outing, now).toCheck.filter((line) => line.id === "bulletin-etat");
  it("une seule ligne, vers Conditions, pour un bulletin qui ne couvre pas, expiré ou en panne", () => {
    expect(lines(zoned(zone()))).toEqual([]);
    for (const patch of [
      { extract: extract({ validFrom: noon + 40 * HOUR, validTo: noon + 60 * HOUR, publishedAt: noon + 30 * HOUR }) },
      { extract: extract({ validFrom: noon - 80 * HOUR, validTo: noon - 60 * HOUR }) },
      { status: "panne" as const, extract: null },
      { status: "expire" as const, extract: null },
    ]) {
      const found = lines(zoned(zone(patch)));
      expect(found).toHaveLength(1);
      expect(found[0].step).toBe("conditions");
    }
    const two = zoned(zone({ status: "panne", extract: null }));
    two.prep!.zones!["slf/b"] = zone({ key: "slf/b", status: "expire", extract: null, order: 1 });
    expect(lines(two)).toHaveLength(1);
    const kept = draft();
    kept.prep!.bulletins = { slf: extract({ place: placeKey(place), validFrom: noon - 80 * HOUR, validTo: noon - 60 * HOUR }) };
    expect(lines(kept)).toHaveLength(1);
  });
});

describe("longueur dans une zone", () => {
  it("n'écrit jamais 0 m", () => {
    expect(zoneShare(zone({ lengthM: 0 }))).toBe("au point haut seulement");
    expect(zoneShare(zone({ lengthM: 20, high: false }))).toMatch(/^moins de 50\sm sur 17,3\skm$/);
    expect(zoneShare(zone())).toMatch(/^4,0\skm sur 17,3\skm, zone du point haut$/);
  });
});

describe("décision « avant ce changement »", () => {
  const relief = (readAt: number) => ({ track: trackKey(climb.text), readAt, slopes: { status: "failed" }, glaciers: { asked: [], failed: [], border: [], uncovered: [], crossed: [] }, bulletin: null });
  const decided = () => decide(zoned(zone()), "go" as never, now.getTime());

  it("un nouveau bulletin de zone ou un autre terrain la marque", () => {
    const kept = decided();
    expect(changedSinceDecision(kept)).toBe(false);
    expect(changedSinceDecision(zoned(zone({ extract: extract({ publishedAt: noon }) }), kept))).toBe(true);
    expect(changedSinceDecision({ ...kept, prep: { ...kept.prep!, relief: relief(1) } })).toBe(true);
  });

  it("une relecture au contenu identique ne la marque pas", () => {
    const withRelief = zoned(zone());
    withRelief.prep!.relief = relief(1);
    withRelief.prep!.bulletins = { slf: extract({ place: placeKey(place) }) };
    const kept = decide(withRelief, "go" as never, now.getTime());
    const again = zoned(zone({ readAt: noon, extract: extract({ readAt: noon }) }), { ...kept, prep: { ...kept.prep!, relief: relief(noon), bulletins: { slf: extract({ place: placeKey(place), readAt: noon }) } } });
    expect(changedSinceDecision(again)).toBe(false);
  });
});

describe("état d'une zone", () => {
  it("à jour, ancienne ou sans bulletin", () => {
    expect(zoneStanding({ entry: zone(), stale: false }, day, now.getTime())).toBe("current");
    expect(zoneStanding({ entry: zone(), stale: true }, day, now.getTime())).toBe("old");
    expect(zoneStanding({ entry: zone({ status: "expire", extract: null }), stale: false }, day, now.getTime())).toBe("old");
    for (const status of ["panne", "aucun"] as const) expect(zoneStanding({ entry: zone({ status, extract: null }), stale: false }, day, now.getTime())).toBe("missing");
  });
});

describe("panne AINEVA ou Aran sous la trace", () => {
  it("est dite sans réponse", async () => {
    const deps: TerrainDeps = {
      tiles: async () => () => 2000, zones: async (list) => list.map(() => []), fetcher: async () => new Response("{}"), inventory: async () => [],
      bulletins: { slf: vi.fn(), euregio: vi.fn(), massifs: async () => [], aineva: async () => ({ status: "failed" }), aran: async () => ({ status: "failed" }) },
      now: () => now.getTime(),
    };
    const gpxOf = (points: [number, number][]) => ({ segments: [{ points: points.map(([lat, lon]) => ({ lat, lon, ele: null, time: null })) }], waypoints: [] }) as unknown as ParsedGpx;
    const read = (points: [number, number][]) => readTrackTerrain(gpxOf(points), { key: "k", day, ign: { enabled: false, url: "" } }, deps);
    expect((await read([[46.35, 9.9], [46.36, 9.9]])).bulletin?.silent).toEqual(["AINEVA"]);
    expect((await read([[42.7, 0.8], [42.71, 0.8]])).bulletin?.silent).toEqual(["Val d’Aran"]);
  });
});

describe("sortie de plusieurs jours au point haut", () => {
  const trip = () => ({ ...draft({ days: "3" }), timing: { ...draft().timing, start: "08:00" } });

  it("aucune heure de passage, et chaque jour lu sans en désigner un", () => {
    expect(highPassage(trip())).toBeNull();
    const values = topRead(trip()).values;
    expect(values.basis).toBe("sejour");
    expect(dayParts(values).map((part) => part.day)).toEqual([day, "2027-01-06", "2027-01-07"]);
    expect(values).not.toHaveProperty("during");
  });

  it("se relit, et devient ancienne quand le nombre de jours la dépasse", () => {
    const outing = withTopRead(trip(), topRead(trip()));
    expect(dayParts(readTop(outing.prep!.top)!.values)).toHaveLength(3);
    expect(topStale(outing)).toBe(false);
    // Plus de jours que ce que la prévision couvrait : les jours en plus sont dits non couverts.
    expect(topStale({ ...outing, details: { ...outing.details, days: "4" } })).toBe(false);
    expect(topStale({ ...outing, details: { ...outing.details, days: "2" } })).toBe(true);
    expect(topStale({ ...outing, details: { ...outing.details, days: "" } })).toBe(true);
    const single = { ...draft(), timing: trip().timing };
    expect(topStale({ ...withTopRead(single, topRead(single)), details: { ...single.details, days: "3" } })).toBe(true);
  });
});

describe("synthèse, rubrique avalanche", () => {
  const state = (...standings: ("current" | "old" | "missing")[]) => buildSynthesis({
    gpx: { segments: [], waypoints: [] }, now: now.getTime(), available: { weather: false, webcams: false }, weather: null,
    avalanche: { entries: [], withoutBulletin: [], unreachable: [], frenchMassifMissing: false, zones: standings.map((standing) => ({ text: "Zone", standing })) },
    aspects: { status: "unknown" }, huts: [], webcams: { step: "not-loaded" }, toVerify: [],
  } as unknown as SynthesisInput).lines.find((line) => line.id === "avalanche")!.state;
  it("« Chargé » seulement avec au moins un bulletin de zone à jour", () => {
    expect(state("current", "missing")).toBe("known");
    expect(state("old", "missing")).toBe("expired");
    expect(state("missing", "missing")).toBe("none");
  });
});

describe("affichage", () => {
  it("une zone sans bulletin ou en panne porte l'heure de sa lecture", () => {
    for (const status of ["panne", "aucun"] as const) {
      const html = renderToStaticMarkup(createElement(Zones, { zones: [{ entry: zone({ status, extract: null }), stale: false }], date: day, now: now.getTime(), done: false, heading: "h3" }));
      expect(html).toMatch(/4\sjanvier.*21\sh\s00/);
    }
  });

  it("plusieurs jours : dit pourquoi il n'y a pas d'heure de passage", () => {
    const outing = { ...draft({ days: "3" }), timing: { ...draft().timing, start: "08:00" } };
    const html = renderToStaticMarkup(createElement(TopValues, { top: topRead(outing), passage: null, start: "08:00", days: 3 }));
    expect(html).toContain("Sortie de plusieurs jours");
    expect(html).toContain("sans en désigner un");
    expect(html).not.toContain("Passage estimé");
    expect(html).not.toContain("Ton horaire a changé");
  });
});
