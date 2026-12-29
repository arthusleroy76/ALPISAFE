import { describe, expect, it } from "vitest";
import { shownDangers } from "@/features/preparation-sorties/logique/dangers/shown";
import { factsFor } from "@/features/preparation-sorties/logique/dangers/facts";
import { activityOfRoute, droppedScales, fromRoute } from "@/features/preparation-sorties/logique/dangers/activity";
import { readDangerNotes, withDangerNote } from "@/features/preparation-sorties/logique/dangers/notes";
import { DANGERS, selectDangers, type DangerId } from "@/features/preparation-sorties/logique/dangers/table";
import { newDraft, withWhen } from "@/features/preparation-sorties/logique/parcours/draft";
import { readPrep, type PrepPlace, type SlotCopy } from "@/features/preparation-sorties/logique/parcours/prep";
import { buildReview } from "@/features/preparation-sorties/logique/parcours/review";
import { mergeOutings } from "@/features/preparation-sorties/logique/sortie/merge";
import { withActivity } from "@/features/preparation-sorties/logique/sortie/rating";
import { readSavedOuting, type SavedOuting } from "@/features/preparation-sorties/logique/sortie/saved";
import { STEEP_SLOPE, trackKey, type TrackTerrain } from "@/features/preparation-sorties/logique/parcours/terrain";
import { momentText } from "@/features/preparation-sorties/logique/parcours/states";
import type { TopRead } from "@/features/preparation-sorties/logique/parcours/weather-top";
import { formatWhole } from "@/features/meteo-avalanches/meteo/logique/forecast";
import type { ParsedGpx } from "@/shared/gpx/types";
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { frActivite } from "@/shared/i18n/fr-activite";
import { frDangers } from "@/shared/i18n/fr-dangers";
import { frTerrain } from "@/shared/i18n/fr-terrain";
import { topTexts } from "@/shared/i18n/fr-point-haut";
import { formatDistance, formatElevation } from "@/shared/trace/format";

const ids = (input: Parameters<typeof selectDangers>[0]) => selectDangers(input).ids;
const NOW = new Date("2026-12-28T12:00:00Z");
const place: PrepPlace = { kind: "massif", name: "Vanoise", where: "France", lat: 45.4, lng: 6.8, zoom: 10, source: "alpisafe", url: null };
const outing = (date = "", activity: "" | "ski" | "alpinisme" | "randonnee" = ""): SavedOuting => {
  const base = withWhen(newDraft(place, NOW, "a"), date ? { date } : null);
  return { ...base, rating: withActivity(base.rating, activity) };
};

describe("table des dangers", () => {
  it("tient les quatorze dangers de l'avis, chacun avec ses textes et ses sources datées", () => {
    expect(DANGERS).toHaveLength(14);
    for (const { id, name } of DANGERS) {
      expect(name.length).toBeGreaterThan(3);
      const text = frDangers.dangers[id];
      for (const part of [text.what, text.favours, text.effects, text.prevent, text.protect, text.act]) expect(part.length).toBeGreaterThan(0);
      expect(text.sources.length).toBeGreaterThan(0);
      for (const source of text.sources) {
        expect(frDangers.sources[source].url).toMatch(/^https:\/\//);
        expect(frDangers.sources[source].publisher.length).toBeGreaterThan(1);
      }
    }
    expect(frDangers.readOn).toContain("28/12/2026");
  });

  it("ski en hiver : avalanches, crevasses, séracs ; ni orage, ni chaleur, ni crue", () => {
    const shown = ids({ activity: "ski", date: "2027-01-16" });
    expect(shown).toEqual(expect.arrayContaining(["plaque", "neige-humide", "corniche", "crevasse", "serac", "froid", "brouillard", "fatigue", "glissade"]));
    for (const id of ["orage", "chaleur", "crue", "pierres", "chute-rocher"] as DangerId[]) expect(shown).not.toContain(id);
  });

  it("alpinisme en juillet : l'avalanche, l'orage et les pierres sont montrés", () => {
    const shown = ids({ activity: "alpinisme", date: "2027-07-10" });
    expect(shown).toEqual(expect.arrayContaining(["plaque", "neige-humide", "crevasse", "serac", "orage", "pierres", "chaleur", "crue", "chute-rocher"]));
  });

  it("sans activité ni date : tout, en disant pourquoi", () => {
    const all = selectDangers({ activity: "", date: "" });
    expect(all.ids).toHaveLength(14);
    expect(all).toMatchObject({ noActivity: true, noDate: true });
    expect(selectDangers({ activity: "ski", date: "2027-01-16" })).toMatchObject({ noActivity: false, noDate: false });
  });

  it("une période montre les dangers de toutes ses saisons", () => {
    expect(ids({ activity: "randonnee", date: "", period: { from: "2027-02-20", to: "2027-03-10" } })).toContain("orage");
    expect(ids({ activity: "randonnee", date: "", period: { from: "2027-01-02", to: "2027-01-10" } })).not.toContain("orage");
  });

  it("crevasse en randonnée : montrée sans réponse, cachée seulement si la trace ne touche aucun contour lu", () => {
    expect(ids({ activity: "randonnee", date: "2027-07-10" })).toContain("crevasse");
    expect(ids({ activity: "randonnee", date: "2027-07-10", crossesGlacier: false })).not.toContain("crevasse");
    expect(ids({ activity: "escalade", date: "2027-07-10" })).not.toContain("crevasse");
    expect(ids({ activity: "escalade", date: "2027-07-10", crossesGlacier: true })).toContain("crevasse");
  });

  it("un code d'orage dans la prévision montre l'orage en toute saison", () => {
    expect(ids({ activity: "ski", date: "2027-01-16", storm: true })).toContain("orage");
  });
});

const slot = (id: SlotCopy["id"], extra: Partial<SlotCopy> = {}): SlotCopy => ({
  id, missing: 0, lowestTemperature: -8, highestTemperature: -2, strongestGust: { value: 45, time: 0 }, precipitation: 0.5, snowfall: 1, lowestFreezing: 900, highestFreezing: 1400, phenomena: [], ...extra,
});
const withForecast = (base: SavedOuting, phenomena: SlotCopy["phenomena"] = []): SavedOuting => ({
  ...base,
  prep: {
    ...base.prep!,
    weather: { note: "", read: { askedAt: NOW.getTime(), day: base.details.date, copy: { runAt: null, elevation: 1800, timezone: "Europe/Paris", slots: [slot("nuit"), slot("matin"), slot("apres-midi", { phenomena }), slot("soir")] } } },
    basis: { ...base.prep!.basis, meteo: { place: "45.4000,6.8000", placeName: "Vanoise", when: base.details.date } },
  },
});
const track: ParsedGpx = { name: "f", waypoints: [], warnings: [], segments: [{ name: null, kind: "track", points: [{ lat: 45, lon: 6, ele: 1500, time: null }, { lat: 45.1, lon: 6, ele: 2900, time: null }] }] } as unknown as ParsedGpx;
const said = (id: DangerId, o: SavedOuting, extra: Partial<Parameters<typeof factsFor>[2]> = {}) => factsFor(id, o, { track: null, now: NOW.getTime(), ...extra });
const text = (...args: Parameters<typeof said>) => said(...args).map((fact) => fact.text).join(" ");

describe("faits de la sortie", () => {
  it("sans rien de gardé, dit ce qui manque et mène à l'étape", () => {
    const facts = said("plaque", outing("2026-12-30", "ski"));
    expect(facts.find((fact) => /bulletin/i.test(fact.text))?.go?.step).toBe("conditions");
    expect(facts.find((fact) => /trace/i.test(fact.text))?.go?.step).toBe("lieu");
    expect(facts.find((fact) => /prévision/i.test(fact.text))?.go?.step).toBe("meteo");
    expect(said("fatigue", outing())).toEqual(expect.arrayContaining([expect.objectContaining({ go: expect.objectContaining({ step: "organisation" }) })]));
  });

  it("corniche et sérac : AlpiSafe ne les repère pas", () => {
    for (const id of ["corniche", "serac"] as const) expect(text(id, outing())).toContain("AlpiSafe ne les repère pas.");
  });

  it("donne les altitudes de la trace, la prévision avec son heure et l'heure de départ", () => {
    const base = withForecast(outing("2026-12-30", "ski"));
    const read = { ...base, timing: { ...base.timing, start: "07:30" }, main: { fileName: "f.gpx", text: "<gpx/>", demo: false } };
    expect(text("froid", read, { track })).toMatch(/de -8 à -2 °C/);
    expect(text("froid", read, { track })).toMatch(/Prévision lue le/);
    expect(text("plaque", read, { track })).toMatch(/1.500.m à 2.900.m/);
    expect(text("fatigue", read, { track })).toContain("7 h 30");
  });

  it("une prévision faite pour une autre date n'est pas reprise", () => {
    const moved = withWhen(withForecast(outing("2026-12-30", "ski")), { date: "2027-01-02" });
    expect(text("froid", moved)).not.toMatch(/de -8 à/);
  });

  it("cite le bulletin lu avec sa validité, et dit quand il ne couvre pas le jour", () => {
    const base = outing("2027-01-10", "ski");
    const bulletin = { service: "slf" as const, zone: "Verbier", authors: [], place: "45.4000,6.8000", readAt: NOW.getTime(), publishedAt: NOW.getTime(), validFrom: NOW.getTime() - 3_600_000, validTo: NOW.getTime() + 3_600_000, ratings: [], problems: [], aspects: [], warning: "" };
    const read = { ...base, prep: { ...base.prep!, bulletins: { slf: bulletin } } };
    expect(text("plaque", read)).toMatch(/SLF.*Verbier.*jusqu’au/);
    expect(text("plaque", read)).toContain("Il ne couvre pas le jour de ta sortie.");
    expect(text("plaque", read, { now: NOW.getTime() + 7_200_000 })).toContain("expiré");
  });

  it("orage : le code prévu est cité ; son absence ne conclut rien", () => {
    const storm = withForecast(outing("2027-07-10", "alpinisme"), [{ code: 95, label: "Orage", from: Date.UTC(2027, 6, 10, 13) / 1000, to: Date.UTC(2027, 6, 10, 15) / 1000 }]);
    expect(text("orage", storm)).toMatch(/code 95/);
    expect(text("orage", withForecast(outing("2027-07-10", "alpinisme")))).toContain("Cela ne dit pas qu’il n’y en aura pas.");
  });

  it("glacier : jamais « pas de glacier », et sans lecture mène au bloc du terrain", () => {
    expect(said("crevasse", outing()).at(0)?.go?.step).toBe("terrain");
    expect(text("crevasse", outing())).toBe(frDangers.fact.glacierUnknown);
  });
});

const traceMain = { fileName: "f.gpx", text: "<gpx/>", demo: false };
const traceKey = trackKey(traceMain.text);
const glaciersOf = (patch: Partial<TrackTerrain["glaciers"]> = {}): TrackTerrain["glaciers"] => ({
  asked: ["ign"], failed: [], truncated: false, border: [], uncovered: [], uncoveredM: 0, uncoveredTotal: 0, crossed: [], crossedTotal: 0, ...patch,
});
const reliefOf = (patch: Partial<TrackTerrain> = {}): TrackTerrain => ({
  track: traceKey, readAt: NOW.getTime(), slopes: { status: "ok", stepM: 20, resolutionM: 13, unreadM: 0, total: 0, steepM: 0, portions: [] }, glaciers: glaciersOf(), bulletin: null, ...patch,
});
/** Pour les tests de sélection (`shownDangers`, `buildReview`) : un relief gardé qui vaut pour la trace de la sortie. */
const withRealRelief = (o: SavedOuting, relief: TrackTerrain): SavedOuting => ({ ...o, main: traceMain, prep: { ...o.prep!, relief } });
const traced = (date = "", activity: "" | "ski" | "alpinisme" | "randonnee" = "") => ({ ...outing(date, activity), main: traceMain });

describe("glacier croisé, cité, et ce qui n'a pas été lu", () => {
  it("sans lecture, ou lecture d'une autre trace : la fiche mène au bloc du terrain", () => {
    expect(text("crevasse", traced())).toBe(frDangers.fact.glacierUnknown);
    expect(said("crevasse", traced()).at(0)?.go?.step).toBe("terrain");
  });

  it("croisé : cite les noms, y compris les contours sans nom publié", () => {
    const crossed: TrackTerrain["glaciers"]["crossed"] = [
      { fromM: 0, toM: 100, name: "Glacier de la Vanoise", source: "ign", year: 2020 },
      { fromM: 200, toM: 300, name: "", source: "ign", year: null },
    ];
    const relief = reliefOf({ glaciers: glaciersOf({ crossed, crossedTotal: 2 }) });
    const say = text("crevasse", outing(), { relief });
    expect(say).toContain("Glacier de la Vanoise");
    expect(say).toContain(frTerrain.unnamed);
  });

  it("non croisé mais incomplet : le dit, avec les sources en panne et la frontière proche", () => {
    const relief = reliefOf({ glaciers: glaciersOf({ failed: ["suisse"], uncoveredM: 400, border: ["Italie"] }) });
    const say = text("crevasse", outing(), { relief });
    expect(say).toContain(frDangers.fact.glacierUnread);
    expect(say).toContain(frTerrain.notRead([frTerrain.sourceName.suisse]));
    expect(say).toContain(frTerrain.uncoveredShort(formatDistance(400)));
    expect(say).toContain(frTerrain.border(["Italie"]));
  });

  it("non croisé et complet : AlpiSafe dit que la trace ne croise aucun contour lu, et le cache en randonnée", () => {
    expect(text("crevasse", outing(), { relief: reliefOf() })).toBe(frDangers.fact.glacierUnread);
    const o = withRealRelief(traced("2027-07-10", "randonnee"), reliefOf());
    expect(shownDangers(o).dangers.map((d) => d.id)).not.toContain("crevasse");
  });

  it("croisé : montré même pour une activité qui ne croise pas de glacier d'habitude", () => {
    const crossed: TrackTerrain["glaciers"]["crossed"] = [{ fromM: 0, toM: 50, name: "Glacier", source: "ign", year: 2020 }];
    const base = traced("2027-07-10", "");
    const escalade = { ...base, rating: withActivity(base.rating, "escalade") };
    const o = withRealRelief(escalade, reliefOf({ glaciers: glaciersOf({ crossed, crossedTotal: 1 }) }));
    expect(shownDangers(o).dangers.map((d) => d.id)).toContain("crevasse");
  });
});

describe("Conditions et Relire donnent la même liste, glacier compris", () => {
  it("un glacier croisé fait apparaître la crevasse sur les deux écrans", () => {
    const crossed: TrackTerrain["glaciers"]["crossed"] = [{ fromM: 0, toM: 50, name: "Glacier", source: "ign", year: 2020 }];
    const base = traced("2027-07-10", "");
    const escalade = { ...base, rating: withActivity(base.rating, "escalade") };
    const o = withRealRelief(escalade, reliefOf({ glaciers: glaciersOf({ crossed, crossedTotal: 1 }) }));
    expect(buildReview(o, NOW).dangers.map((d) => d.id)).toEqual(shownDangers(o).dangers.map((d) => d.id));
  });
});

describe("pentes à 30° et plus sous la trace, pour les avalanches et la glissade", () => {
  const steep = (patch: Partial<Extract<TrackTerrain["slopes"], { status: "ok" }>> = {}): TrackTerrain =>
    reliefOf({
      slopes: {
        status: "ok", stepM: 20, resolutionM: 13, unreadM: 0, total: 2, steepM: 450,
        portions: [
          { fromM: 100, toM: 300, lowM: 2000, highM: 2200, maxSlope: 34, aspects: ["N"] },
          { fromM: 500, toM: 650, lowM: 2300, highM: 2450, maxSlope: 38, aspects: ["NE"] },
        ],
        ...patch,
      },
    });

  it("plaque et neige humide citent la longueur, les altitudes extrêmes, les orientations et la date, et rappellent que ça peut venir de plus haut", () => {
    const relief = steep();
    const plaque = text("plaque", outing("2027-01-16", "ski"), { relief });
    expect(plaque).toContain(formatDistance(450));
    expect(plaque).toContain(frTerrain.altitude(formatElevation(2000), formatElevation(2450)));
    expect(plaque).toContain("nord");
    expect(plaque).toContain("nord-est");
    expect(plaque).toContain(frTerrain.above);
    expect(plaque).toContain(frTerrain.readOn(momentText(relief.readAt)));
    expect(text("neige-humide", outing("2027-01-16", "ski"), { relief })).toContain(frTerrain.above);
  });

  it("glissade cite la même longueur, sans en faire un seuil de glissade", () => {
    const glissade = text("glissade", outing("2027-01-16", "ski"), { relief: steep() });
    expect(glissade).toContain(formatDistance(450));
    expect(glissade).not.toContain(frTerrain.above);
    expect(glissade).not.toMatch(/seuil/i);
  });

  it("aucune portion : la phrase déjà écrite dans fr-terrain.ts, jamais « pas de pente raide »", () => {
    const none = text("plaque", outing("2027-01-16", "ski"), { relief: steep({ total: 0, steepM: 0, portions: [] }) });
    expect(none).toContain(frTerrain.noneSteep(STEEP_SLOPE));
    expect(none).not.toMatch(/pas de pente raide/i);
  });

  it("une partie non lue se dit en plus du reste", () => {
    const partial = text("plaque", outing("2027-01-16", "ski"), { relief: steep({ unreadM: 300 }) });
    expect(partial).toContain(frTerrain.unread(formatDistance(300)));
  });

  it("relief en panne : le dit sans inventer de pente", () => {
    const failed = text("plaque", outing("2027-01-16", "ski"), { relief: reliefOf({ slopes: { status: "failed" } }) });
    expect(failed).toContain(frTerrain.slopesFailed);
  });

  it("trace changée ou terrain non lu : le dit, avec un lien vers le bloc du terrain", () => {
    const facts = said("plaque", outing("2027-01-16", "ski"));
    const found = facts.find((fact) => fact.text === frDangers.fact.terrainUnread);
    expect(found?.go?.step).toBe("terrain");
  });
});

const HOUR = 3600;
const topLevel = (role: "low" | "mid" | "high", patch: Partial<TopRead["values"]["levels"][number]> = {}): TopRead["values"]["levels"][number] => ({
  role, elevation: role === "high" ? 2900 : 1500, expected: 24, missing: 0, gustMissing: 0, feelsMissing: 0, freezingMissing: 0, codeMissing: 0, capeMissing: 0,
  temperatureMin: -8, temperatureMax: -2, feels: { value: -15, time: 0 }, gust: { value: 45, time: 0 }, freezingMin: 1800, freezingMax: 1800, ...patch,
});
const topOf = (patch: Partial<TopRead["values"]> = {}): TopRead => ({
  askedAt: NOW.getTime(), place: "45.4000,6.8000", track: traceKey, day: "2027-01-16",
  values: {
    timezone: "Europe/Paris", day: "2027-01-16", start: "",
    levels: [topLevel("low"), topLevel("high")],
    night: { from: 0, to: 6 * HOUR, until: "06:00", expected: 12, missing: 0, freezingMissing: 0, cloudMissing: 0, temperatureMin: -5, temperatureMax: -1, freezingMin: 1800, freezingMax: 1900, cloud: 40 },
    storm: { hours: [], known: 24, expected: 24 },
    cape: { value: 100, time: 0 },
    ...patch,
  },
});
/** `prep.top`, pour les tests de sélection (`shownDangers`, `buildReview`) : un relevé qui vaut pour la trace et le lieu de la sortie. */
const withRealTop = (o: SavedOuting, top: TopRead): SavedOuting => ({ ...o, main: traceMain, prep: { ...o.prep!, top } });

describe("valeurs au point haut, reprises dans les fiches des dangers", () => {
  it("froid : l'indice de refroidissement éolien le plus bas, le vent et la température, avec altitude, jour et heure de lecture", () => {
    const say = text("froid", outing("2027-01-16", "ski"), { top: topOf() });
    expect(say).toContain(formatWhole(2900));
    expect(say).toContain(formatWhole(-15));
    expect(say).toContain(formatWhole(45));
    expect(say).toContain(formatWhole(-8));
  });

  it("neige humide : la nuit au point haut, avec le rappel que ce n'est pas une observation du regel", () => {
    const say = text("neige-humide", outing("2027-01-16", "ski"), { top: topOf() });
    expect(say).toContain(topTexts.nightLimit);
    expect(say).toContain("40 %");
  });

  it("pierres : l'isotherme 0 °C au point haut", () => {
    const say = text("pierres", outing("2027-01-16", "ski"), { top: topOf() });
    expect(say).toContain(formatWhole(1800));
  });

  it("orage : les heures d'orage lues aux altitudes de la trace", () => {
    const calm = text("orage", outing("2027-01-16", "ski"), { top: topOf() });
    expect(calm).toContain(topTexts.noStorm);
    const unknown = text("orage", outing("2027-01-16", "ski"), { top: topOf({ storm: { hours: [], known: 0, expected: 24 } }) });
    expect(unknown).toContain(topTexts.stormUnknown);
    const stormy = text("orage", outing("2027-01-16", "ski"), { top: topOf({ storm: { hours: [{ time: Date.UTC(2027, 0, 16, 14) / 1000, code: 95 }], known: 24, expected: 24 } }) });
    expect(stormy).toMatch(/code 95/);
  });

  it("heures manquantes : comptées à côté de la valeur, comme dans TopValues", () => {
    const say = text("froid", outing("2027-01-16", "ski"), { top: topOf({ levels: [topLevel("low"), topLevel("high", { missing: 6, gustMissing: 6 })] }) });
    expect(say).toContain(topTexts.holes(6, 24));
  });

  it("prep.top périmé ou absent : garde la prévision du lieu, avec son altitude", () => {
    const withForecastRead = withForecast(outing("2027-01-16", "ski"));
    expect(text("froid", withForecastRead)).toMatch(/Prévision lue/);
    expect(text("froid", withForecastRead)).not.toContain(formatWhole(-15));
  });

  it("un code d'orage dans prep.top fait apparaître la fiche Orage, comme un orage prévu, sur les deux écrans", () => {
    const stormy = withRealTop(traced("2027-01-16", "ski"), topOf({ storm: { hours: [{ time: Date.UTC(2027, 0, 16, 14) / 1000, code: 95 }], known: 24, expected: 24 } }));
    expect(shownDangers(stormy).dangers.map((d) => d.id)).toContain("orage");
    expect(buildReview(stormy, NOW).dangers.map((d) => d.id)).toEqual(shownDangers(stormy).dangers.map((d) => d.id));
  });
});

describe("activité donnée par la source", () => {
  it("n'en retient qu'une seule, sinon rien", () => {
    expect(activityOfRoute(["skitouring"])).toBe("ski");
    expect(activityOfRoute(["hiking"])).toBe("randonnee");
    expect(activityOfRoute(["via_ferrata"])).toBe("via-ferrata");
    expect(activityOfRoute(["skitouring", "snow_ice_mixed"])).toBe("");
    expect(activityOfRoute(["mountain_biking"])).toBe("");
    expect(activityOfRoute([])).toBe("");
  });
});

describe("notes par danger", () => {
  it("s'ajoutent, s'effacent et se relisent sans jamais planter", () => {
    const noted = withDangerNote(outing(), "orage", "Redescendre avant midi");
    expect(noted.prep?.dangerNotes).toEqual({ orage: "Redescendre avant midi" });
    expect(withDangerNote(noted, "orage", "").prep?.dangerNotes).toBeUndefined();
    expect(readDangerNotes(null)).toBeUndefined();
    expect(readDangerNotes({ orage: 3, "": "x", froid: "  " })).toBeUndefined();
    expect(readDangerNotes({ orage: "x".repeat(900) })!.orage).toHaveLength(600);
  });

  it("une ancienne sortie sans le champ s'ouvre comme avant", () => {
    const old = JSON.parse(JSON.stringify(outing())) as SavedOuting;
    const read = readSavedOuting(old)!;
    expect(read.prep).not.toHaveProperty("dangerNotes");
    expect(readPrep(old.prep)).not.toHaveProperty("dangerNotes");
    expect(read.version).toBe(1);
  });

  it("deux écrans gardent chacun leur note, et une note effacée reste effacée", () => {
    const base = withDangerNote(outing(), "froid", "Gants");
    const mine = withDangerNote(base, "orage", "A");
    const stored = withDangerNote(base, "brouillard", "B");
    expect(mergeOutings(base, mine, stored, "t").prep?.dangerNotes).toEqual({ froid: "Gants", orage: "A", brouillard: "B" });
    expect(mergeOutings(base, withDangerNote(base, "froid", ""), stored, "t").prep?.dangerNotes).toEqual({ brouillard: "B" });
  });

  it("Relire liste les noms et les notes", () => {
    const review = buildReview(withDangerNote(outing("2027-01-16", "ski"), "plaque", "Versant nord"), NOW);
    expect(review.dangers.find((line) => line.id === "plaque")).toEqual({ id: "plaque", name: "Avalanche de plaque", note: "Versant nord" });
    expect(review.dangers.map((line) => line.id)).not.toContain("chaleur");
  });
});

/** Section 6 de l'avis de l'expert montagne. */
const FORBIDDEN = [
  /(?<![\p{L}])sûre?s?(?![\p{L}])/iu, /sans danger/i, /pas de risque/i, /risque (faible|élevé)/i, /conditions favorables/i, /bon regel/i, /avant l.orage/i, /tu as le temps/i,
  /pente non avalancheuse/i, /hors zone dangereuse/i, /pas de glacier/i, /aucun danger/i, /tu es protégé/i, /grâce au DVA/i, /groupe adapté/i, /niveau suffisant/i,
  /tout le monde est équipé/i, /(?<![\p{L}])prête?s?(?![\p{L}])/iu, /complet/i, /(?<![\p{L}])OK(?![\p{L}])/iu, /feu vert/i, /112 passe partout/i, /les secours arrivent/i, /rien à signaler/i,
];
const strings = (value: unknown): string[] =>
  typeof value === "string" ? [value]
    : typeof value === "function" ? strings((value as (...args: string[]) => string)("a", "b", "c"))
      : value && typeof value === "object" ? Object.values(value).flatMap(strings) : [];

describe("mots interdits", () => {
  it("aucun texte des dangers ne les emploie", () => {
    const all = [...strings(frDangers), ...strings(frActivite), ...DANGERS.map((danger) => danger.name)];
    expect(all.length).toBeGreaterThan(150);
    for (const word of FORBIDDEN) expect(all.filter((line) => word.test(line)), String(word)).toEqual([]);
  });

  it("aucune phrase écartée de l'avis n'est reprise", () => {
    const all = strings(frDangers).join(" ");
    for (const cut of [/avec de l.entraînement/i, /personnes au-dessus/i, /avant la nuit/i, /à l.écart du lit|du lit\. /i]) expect(all).not.toMatch(cut);
  });
});

describe("changement d'activité et cotation saisie", () => {
  it("nomme chaque référentiel qui tombe, avec la cotation gardée", () => {
    const base = outing("", "alpinisme");
    const rated = { ...base, rating: { ...base.rating, scale: "cas-montagne" as const, grade: "PD" } };
    expect(droppedScales(rated, "ski")).toEqual([expect.objectContaining({ grade: "PD" })]);
    expect(droppedScales(rated, "alpinisme")).toEqual([]);
    expect(droppedScales(base, "ski")).toEqual([]);
    expect(withActivity(rated.rating, "ski").grade).toBe("PD");
  });
});

const withSlots = (base: SavedOuting, slots: SlotCopy[]): SavedOuting => {
  const read = withForecast(base);
  return { ...read, prep: { ...read.prep!, weather: { note: "", read: { ...read.prep!.weather.read!, copy: { ...read.prep!.weather.read!.copy!, slots } } } } };
};
const empty = (id: SlotCopy["id"]) => slot(id, { missing: 6, lowestTemperature: null, highestTemperature: null, strongestGust: { value: null, time: null }, precipitation: null, snowfall: null, lowestFreezing: null, highestFreezing: null });
const inPeriod = (from: string, to: string) => {
  const base = withWhen(newDraft(place, NOW, "a"), { period: { from, to } });
  return { ...base, rating: withActivity(base.rating, "ski") };
};
/** Une prévision lue pour `day`, sur une sortie dont la base météo est à jour. */
const readFor = (base: SavedOuting, day: string): SavedOuting => {
  const read = withForecast({ ...base, details: { ...base.details, date: day } });
  const when = base.details.date || (base.prep!.period ? `${base.prep!.period.from}/${base.prep!.period.to}` : "");
  return { ...read, details: base.details, prep: { ...read.prep!, basis: { meteo: { place: "45.4000,6.8000", placeName: "Vanoise", when } } } };
};
const bulletinFrom = (from: string, to: string) => ({ service: "slf" as const, zone: "Verbier", authors: [], place: "45.4000,6.8000", readAt: NOW.getTime(), publishedAt: null, validFrom: Date.parse(from), validTo: Date.parse(to), ratings: [], problems: [], aspects: [], warning: "" });
const withBulletin = (base: SavedOuting, from: string, to: string): SavedOuting => ({ ...base, prep: { ...base.prep!, bulletins: { slf: bulletinFrom(from, to) } } });

describe("prévision incomplète", () => {
  const partial = () => withSlots(outing("2026-12-30", "ski"), [empty("nuit"), empty("matin"), slot("apres-midi"), empty("soir")]);

  it("dit les heures manquantes à côté de chaque valeur", () => {
    const cold = text("froid", partial());
    expect(cold).toMatch(/Air prévu de -8 à -2 °C\. Il manque 18 heures dans la prévision gardée\./);
    expect(cold).toMatch(/Rafales prévues jusqu’à 45 km\/h\. Il manque 18 heures/);
    expect(text("orage", partial())).toMatch(/pas de code d’orage\. Cela ne dit pas qu’il n’y en aura pas\. Il manque 18 heures/);
    expect(text("brouillard", partial())).toMatch(/Il manque 18 heures/);
  });

  it("une somme partielle ne se dit pas sur la journée", () => {
    const flood = text("crue", partial());
    expect(flood).toContain("Précipitations prévues sur les seules heures fournies : 0,5 mm. Il manque 18 heures");
    expect(flood).not.toContain("sur la journée");
  });

  it("nomme les créneaux sans valeur, et ne conclut rien quand aucune heure n'est fournie", () => {
    const gap = withSlots(outing("2026-12-30", "ski"), [slot("nuit"), slot("matin", { highestFreezing: null }), slot("apres-midi"), slot("soir")]);
    expect(text("crue", gap)).toContain("Valeur non fournie : matin.");
    const none = withSlots(outing("2026-12-30", "ski"), [empty("nuit"), empty("matin"), empty("apres-midi"), empty("soir")]);
    expect(text("orage", none)).not.toContain("code d’orage");
    expect(text("orage", none)).toContain("aucune heure");
  });
});

describe("jour de la prévision et du bulletin", () => {
  it("avec une période, ne reprend qu'une prévision dont le jour y tombe", () => {
    const base = inPeriod("2027-02-10", "2027-02-20");
    expect(text("froid", readFor(base, "2027-02-12"))).toContain("Prévision lue");
    expect(text("froid", readFor(base, "2027-01-03"))).not.toContain("Prévision lue");
  });

  it("sans date ni période, dit que le jour manque au lieu de montrer une prévision", () => {
    const facts = said("froid", readFor(outing(), "2026-12-30"));
    expect(facts.map((fact) => fact.text).join(" ")).toContain("Jour de la sortie pas choisi");
    expect(facts.map((fact) => fact.text).join(" ")).not.toContain("Air prévu");
  });

  it("annonce une date passée", () => {
    expect(text("froid", readFor(outing("2026-12-20", "ski"), "2026-12-20"))).toContain("Ce jour est passé.");
    expect(text("froid", outing("2026-12-20", "ski"))).toContain("La date de ta sortie est passée.");
  });

  it("un bulletin se compare à la période, et dit quand le jour n'est pas choisi", () => {
    const february = withBulletin(inPeriod("2027-02-10", "2027-02-20"), "2026-12-28T00:00:00Z", "2026-12-29T16:00:00Z");
    expect(text("plaque", february)).toContain("Il ne couvre pas toute ta période.");
    const covered = withBulletin(inPeriod("2026-12-28", "2026-12-29"), "2026-12-27T16:00:00Z", "2026-12-29T16:00:00Z");
    expect(text("plaque", covered)).not.toContain("couvre pas");
    expect(text("plaque", withBulletin(outing(), "2026-12-28T00:00:00Z", "2026-12-29T16:00:00Z"))).toContain("Jour de la sortie pas choisi : rien ne dit qu’il le couvre.");
  });
});

/** Tous les modules tirés par un fichier, hors imports de types. */
function reached(file: string, seen = new Set<string>()): Set<string> {
  if (seen.has(file)) return seen;
  seen.add(file);
  for (const [, spec] of readFileSync(file, "utf8").matchAll(/^(?:import|export) (?!type )[^;]*?from "([^"]+)";/gm)) {
    const base = spec.startsWith("@/") ? path.join("src", spec.slice(2)) : spec.startsWith(".") ? path.join(path.dirname(file), spec) : null;
    const found = base && [`${base}.ts`, `${base}.tsx`].find((candidate) => existsSync(candidate));
    if (found) reached(found, seen);
  }
  return seen;
}

describe("Relire et Conditions", () => {
  it("donnent la même liste, orage prévu compris", () => {
    const storm = withForecast(outing("2027-01-16", "ski"), [{ code: 95, label: "Orage", from: 0, to: 0 }]);
    const listed = buildReview(storm, NOW).dangers.map((line) => line.id);
    expect(listed).toContain("orage");
    expect(listed).toEqual(shownDangers(storm).dangers.map((danger) => danger.id));
  });

  it("une fiche qui a une note reste, même quand la saison ou l'activité ne la choisit plus", () => {
    const noted = withDangerNote(outing("2027-01-16", "ski"), "chaleur", "Note fictive");
    expect(shownDangers(noted).dangers.map((danger) => danger.id)).toContain("chaleur");
  });

  it("Relire ne charge pas les fiches", () => {
    const files = [...reached("src/features/preparation-sorties/logique/parcours/review.ts")];
    expect(files.length).toBeGreaterThan(5);
    expect(files.filter((file) => file.includes("fr-dangers"))).toEqual([]);
  });
});

describe("notes effacées sur deux écrans", () => {
  const base = () => withDangerNote(withDangerNote(outing(), "froid", "a"), "orage", "b");
  it("chacune reste effacée", () => {
    expect(mergeOutings(base(), withDangerNote(base(), "froid", ""), withDangerNote(base(), "orage", ""), "t").prep).not.toHaveProperty("dangerNotes");
  });
  it("un ajout d'un côté et un effacement de l'autre tiennent tous les deux", () => {
    const start = withDangerNote(outing(), "froid", "a");
    expect(mergeOutings(start, withDangerNote(start, "orage", "b"), withDangerNote(start, "froid", ""), "t").prep?.dangerNotes).toEqual({ orage: "b" });
    expect(mergeOutings(start, withDangerNote(start, "froid", ""), withDangerNote(start, "orage", "b"), "t").prep?.dangerNotes).toEqual({ orage: "b" });
  });
});

describe("heure d'orage", () => {
  it("une seule heure ne se dit pas « de 14 h à 14 h »", () => {
    const at = Date.UTC(2027, 6, 10, 12) / 1000;
    const said = text("orage", withForecast(outing("2027-07-10", "alpinisme"), [{ code: 95, label: "Orage", from: at, to: at }]));
    expect(said).toMatch(/orage à 14.h \(code 95\)/);
  });
});

describe("limites gardées", () => {
  it("un casque ne protège pas contre un gros bloc ; le piolet demande d'avoir appris", () => {
    for (const id of ["pierres", "serac"] as const) expect(frDangers.dangers[id].protect).toContain("Un casque ne protège pas contre un gros bloc.");
    expect(frDangers.dangers.glissade.protect).toBe("Un piolet arrête bien mieux que des bâtons, si tu as appris à t’en servir.");
  });
});

describe("trace", () => {
  const traced = { ...outing("2026-12-30", "ski"), main: { fileName: "f.gpx", text: "<gpx/>", demo: false } };
  it("distingue lecture en cours, échec et altitudes partielles", () => {
    expect(text("chute-rocher", traced)).toBe("Lecture de la trace en cours.");
    expect(text("chute-rocher", traced, { trackFailed: true })).toContain("Trace illisible");
    const partial = { ...track, segments: [{ ...track.segments[0], points: [...track.segments[0].points, { lat: 45.2, lon: 6, ele: null, time: null }] }] } as ParsedGpx;
    expect(text("chute-rocher", traced, { track: partial })).toContain("1 point sur 3 sans altitude");
  });
});

describe("activité donnée par un itinéraire remplacé", () => {
  const first = () => fromRoute(outing(), ["skitouring"]).outing;
  it("suit le nouvel itinéraire et le dit", () => {
    expect(first().rating.activity).toBe("ski");
    expect(fromRoute(first(), ["hiking"])).toMatchObject({ outing: { rating: { activity: "randonnee" } }, changed: "randonnee" });
    expect(fromRoute(first(), ["skitouring"]).changed).toBeNull();
    expect(fromRoute(first(), ["skitouring", "snow_ice_mixed"]).changed).toBeNull();
    expect(fromRoute(first(), ["mountain_biking"])).toMatchObject({ outing: { rating: { activity: "" } }, changed: "" });
  });
  it("ne touche pas une activité choisie par la personne", () => {
    expect(fromRoute(outing("", "alpinisme"), ["hiking"])).toMatchObject({ outing: { rating: { activity: "alpinisme" } }, changed: null });
  });
  it("la marque survit à la relecture et au stockage", () => {
    expect(readSavedOuting(JSON.parse(JSON.stringify(first())))!.prep?.activityFromRoute).toBe("ski");
  });
});

describe("terrain et point haut : rien ne disparaît", () => {
  const sunny = Date.UTC(2027, 6, 10, 12) / 1000;

  it("un orage prévu au lieu reste écrit quand le point haut n'en lit pas", () => {
    const o = withForecast(outing("2027-07-10", "alpinisme"), [{ code: 95, label: "Orage", from: sunny, to: sunny }]);
    const say = text("orage", o, { top: topOf() });
    expect(say).toContain(topTexts.noStorm);
    expect(say).toMatch(/code 95/);
  });

  it("neige humide garde la pluie prévue à côté de la nuit au point haut", () => {
    const o = withForecast(outing("2027-01-16", "ski"));
    const rain = said("neige-humide", o).find((fact) => /précipitation|pluie/i.test(fact.text));
    expect(rain).toBeDefined();
    expect(text("neige-humide", o, { top: topOf() })).toMatch(/précipitation|pluie/i);
  });

  it("aucune source de glaciers n'a répondu : AlpiSafe ne sait pas", () => {
    const say = text("crevasse", outing(), { relief: reliefOf({ glaciers: glaciersOf({ failed: ["ign"] }) }) });
    expect(say).toContain(frDangers.fact.glacierUnknown);
    expect(say).not.toContain(frDangers.fact.glacierUnread);
  });

  it("une liste coupée le dit, pour les glaciers et pour les portions", () => {
    const crossed: TrackTerrain["glaciers"]["crossed"] = [{ fromM: 0, toM: 50, name: "Glacier fictif", source: "ign", year: 2020 }];
    expect(text("crevasse", outing(), { relief: reliefOf({ glaciers: glaciersOf({ crossed, crossedTotal: 3 }) }) })).toContain("Liste coupée");
    const relief = reliefOf({ slopes: { status: "ok", stepM: 20, resolutionM: 13, unreadM: 0, total: 120, steepM: 9000, portions: [{ fromM: 0, toM: 90, lowM: 2000, highM: 2100, maxSlope: 40, aspects: ["N"] }] } });
    expect(text("plaque", outing("2027-01-16", "ski"), { relief })).toContain(frDangers.fact.steepCut(1, 120));
  });
});
