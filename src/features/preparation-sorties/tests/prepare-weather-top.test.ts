import { describe, expect, it } from "vitest";
import { levelsUrl, parseLevels, type Level, type LevelHour, type LevelsForecast } from "@/features/meteo-avalanches/meteo/logique/levels";
import { mergeOutings } from "@/features/preparation-sorties/logique/sortie/merge";
import { readSavedOuting } from "@/features/preparation-sorties/logique/sortie/saved";
import { topTexts } from "@/shared/i18n/fr-point-haut";
import { highPassage } from "@/features/preparation-sorties/logique/parcours/high-passage";
import { newDraft, withContent } from "@/features/preparation-sorties/logique/parcours/draft";
import { placeKey, type PrepPlace } from "@/features/preparation-sorties/logique/parcours/prep";
import { buildReview } from "@/features/preparation-sorties/logique/parcours/review";
import { readTop, topStale, trackKey, withTopRead, type TopRead } from "@/features/preparation-sorties/logique/parcours/weather-top";
import { duringText as durationLine, summarizeTop, uncoveredDays, viewTop, windChill } from "@/features/preparation-sorties/logique/parcours/weather-top-values";

const zone = "Europe/Zurich";
const at = (iso: string) => Date.parse(iso) / 1000;
const HOUR = 3600;
const day = "2026-12-30";
const levels: Level[] = [
  { role: "low", lat: 46.1, lng: 7.2, elevation: 1500 },
  { role: "high", lat: 45.99, lng: 7.37, elevation: 3336 },
];
const empty: LevelHour = { temperature: null, wind: null, gusts: null, precipitation: null, snowfall: null, freezing: null, snowDepth: null, cloud: null, code: null, cape: null };
/** Du 29 à 0 h au 30 à 23 h, heure suisse. */
const times = Array.from({ length: 48 }, (_, i) => at("2026-12-29T00:00:00+01:00") + i * HOUR);
function forecast(write: (time: number, role: Level["role"]) => Partial<LevelHour>): LevelsForecast {
  return { timezone: zone, times, levels: levels.map((level) => ({ level, cell: { lat: level.lat, lng: level.lng }, hours: times.map((time) => ({ ...empty, ...write(time, level.role) })) })) };
}
const calm = forecast((_, role) => ({ temperature: role === "high" ? -15 : -2, wind: 20, gusts: 40, freezing: 1800, cloud: 50, code: 3, cape: 0 }));

describe("windChill (JAG/TI 2001)", () => {
  it("suit la formule dans son domaine", () => {
    // Table publiée par Environnement Canada : -10 °C et 30 km/h font -20 ; -20 °C et 20 km/h font -30 (arrondis).
    expect(Math.round(windChill(-10, 30)!)).toBe(-20);
    expect(Math.round(windChill(-20, 20)!)).toBe(-30);
    expect(windChill(0, 5)).not.toBeNull();
  });
  it("ne rend rien hors du domaine ou sans valeur", () => {
    // Environnement Canada : air à 0 °C au plus, vent d’au moins 5 km/h.
    expect(windChill(0.1, 30)).toBeNull();
    expect(windChill(-10, 4.9)).toBeNull();
    expect(windChill(null, 30)).toBeNull();
    expect(windChill(-10, null)).toBeNull();
  });
});

describe("summarizeTop", () => {
  it("résume chaque étage sur le jour de la sortie", () => {
    const peak = at("2026-12-30T14:00:00+01:00");
    const read = summarizeTop(forecast((time, role) => ({ temperature: role === "high" ? -15 : -2, wind: 20, gusts: time === peak ? 90 : 40, freezing: 1800 })), day, "")!;
    expect(read.levels.map((level) => [level.role, level.elevation])).toEqual([["low", 1500], ["high", 3336]]);
    const top = read.levels[1];
    expect(top).toMatchObject({ expected: 24, missing: 0, temperatureMin: -15, temperatureMax: -15, freezingMin: 1800, freezingMax: 1800 });
    // Le vent moyen, jamais les rafales.
    expect(top.gust).toEqual({ value: 90, time: peak });
    expect(top.feels.value).toBeCloseTo(windChill(-15, 20)!, 5);
  });

  it("dit hors domaine sans inventer un ressenti, et non fourni sans vent", () => {
    const warm = summarizeTop(forecast(() => ({ temperature: 15, wind: 20 })), day, "")!.levels[1];
    expect(warm.feels).toEqual({ value: null, time: null });
    expect(warm.feelsMissing).toBe(0);
    const windless = summarizeTop(forecast(() => ({ temperature: -5 })), day, "")!.levels[1];
    expect(windless.feelsMissing).toBe(24);
  });

  it("une valeur absente reste absente, jamais zéro, et les heures manquantes sont comptées", () => {
    const hole = summarizeTop(forecast((time) => (time < at("2026-12-30T12:00:00+01:00") ? {} : { temperature: -4 })), day, "")!;
    expect(hole.levels[1]).toMatchObject({ missing: 12, temperatureMin: -4, freezingMin: null, freezingMax: null });
    expect(hole.levels[1].gust).toEqual({ value: null, time: null });
    expect(hole.night.cloud).toBeNull();
    expect(hole.cape).toEqual({ value: null, time: null });
    expect(hole.storm).toMatchObject({ known: 0, hours: [] });
    expect(summarizeTop(calm, "2027-01-05", "")).toBeNull();
  });

  it("la nuit va de 18 h la veille à 6 h, à l'heure du lieu, sans coupure au départ", () => {
    const cold = at("2026-12-30T04:00:00+01:00");
    const data = forecast((time, role) => ({
      temperature: role === "low" ? -30 : time === cold ? -19 : -10,
      freezing: time === cold ? 900 : 1500, cloud: time < at("2026-12-30T00:00:00+01:00") ? 0 : 100,
    }));
    for (const start of ["", "01:00", "07:30", "18:00"]) {
      const night = summarizeTop(data, day, start)!.night;
      expect(night).toMatchObject({ from: at("2026-12-29T18:00:00+01:00"), to: at("2026-12-30T06:00:00+01:00"), until: "06:00", expected: 13, missing: 0, freezingMin: 900, freezingMax: 1500, cloud: 54, temperatureMin: -19, temperatureMax: -10 });
      expect(night.cut).toBeUndefined();
    }
  });

  it("la nuit sans la veille dans la réponse dit les heures qui manquent", () => {
    const night = summarizeTop(calm, "2026-12-29", "")!.night;
    expect(night.expected).toBe(13);
    expect(night.missing).toBe(6);
  });

  it("réunit les heures d'orage des étages et garde le CAPE le plus haut avec son heure", () => {
    const first = at("2026-12-30T13:00:00+01:00");
    const second = at("2026-12-30T16:00:00+01:00");
    const read = summarizeTop(forecast((time, role) => ({
      code: role === "low" && time === first ? 95 : role === "high" && time === second ? 97 : 3,
      cape: role === "low" && time === first ? 640 : 10,
    })), day, "")!;
    expect(read.storm).toEqual({ hours: [{ time: first, code: 95 }, { time: second, code: 97 }], known: 24, expected: 24 });
    expect(read.cape).toEqual({ value: 640, time: first });
    for (const code of [96, 97, 99]) expect(summarizeTop(forecast(() => ({ code })), day, "")!.storm.hours).toHaveLength(24);
    expect(summarizeTop(forecast(() => ({ code: 80 })), day, "")!.storm.hours).toEqual([]);
  });
});

describe("orage et CAPE : des points lus, pas des altitudes", () => {
  it("dit « points lus » et que rien n'est recalculé pour l'altitude", () => {
    expect(topTexts.storm("13 h")).toBe("Le modèle prévoit un orage à 13 h, sur au moins un des points lus le long de ta trace.");
    expect(topTexts.cape("640 J/kg à 13 h")).toBe("CAPE le plus haut des points lus : 640 J/kg à 13 h.");
    expect(topTexts.stormFlat).toBe("L’orage et le CAPE ne sont pas recalculés pour l’altitude de chaque point.");
  });
});

describe("indice éolien pendant la sortie estimée", () => {
  const cold = at("2026-12-30T11:00:00+01:00");
  const night = at("2026-12-30T03:00:00+01:00");
  const data = forecast((time, role) => ({ temperature: role === "low" ? -40 : time === night ? -30 : time === cold ? -20 : -5, wind: 20 }));
  const read = (back?: number, days = [0, 0]) => summarizeTop(data, day, "08:30", { days, late: 120, back })!;

  it("s'ajoute au minimum sur 24 h, au point haut, du départ au retour", () => {
    const found = read(6 * 60);
    expect(found.levels[1].feels).toEqual({ value: windChill(-30, 20), time: night });
    expect(found.during).toEqual({ from: at("2026-12-30T08:30:00+01:00"), to: at("2026-12-30T14:30:00+01:00"), feels: { value: windChill(-20, 20), time: cold }, missing: 0, expected: 8 });
    expect(durationLine(found.during!, zone)).toContain("Pendant ta sortie estimée (8 h 30 à 14 h 30) : ");
    expect(durationLine(found.during!, zone)).toContain("à 11 h");
  });

  it("n'est pas donné sans retour estimé", () => {
    expect(read(undefined)).not.toHaveProperty("during");
    expect(summarizeTop(data, day, "08:30")).not.toHaveProperty("during");
  });

  it("compte les heures hors prévision, et date un retour le lendemain", () => {
    const late = read(30 * 60).during!;
    expect(late).toMatchObject({ expected: 32, missing: 16 });
    expect(durationLine(late, zone)).toContain("h sans valeur sur 32");
    expect(durationLine(late, zone)).toMatch(/à 14 h 30 le jeudi 31 décembre/);
  });

  it("se relit avec la copie, et une valeur abîmée ne devient pas zéro", () => {
    const values = read(6 * 60);
    expect(readTop(JSON.parse(JSON.stringify({ ...top(), values })))?.values.during).toEqual(values.during);
    const damaged = JSON.parse(JSON.stringify({ ...top(), values }));
    delete damaged.values.during.missing;
    expect(readTop(damaged)?.values).not.toHaveProperty("during");
  });
});

describe("la demande des étages", () => {
  it("demande nuages, code et CAPE sans dépasser dix variables, et la veille au besoin", () => {
    const url = new URL(levelsUrl("https://api.open-meteo.com", levels, 1));
    const hourly = url.searchParams.get("hourly")!.split(",");
    expect(hourly).toEqual(expect.arrayContaining(["cloud_cover", "weather_code", "cape"]));
    expect(hourly.length).toBeLessThanOrEqual(10);
    expect(url.searchParams.get("past_days")).toBe("1");
    expect(new URL(levelsUrl("https://api.open-meteo.com", levels)).searchParams.get("past_days")).toBeNull();
  });
  it("lit les trois colonnes, et laisse vide une autre unité", () => {
    const body = (unit: string) => levels.map(() => ({
      latitude: 46, longitude: 7, timezone: zone, hourly_units: { cloud_cover: "%", weather_code: "wmo code", cape: unit },
      hourly: { time: [times[0]], cloud_cover: [40], weather_code: [95], cape: [120] },
    }));
    expect(parseLevels(body("J/kg"), levels)!.levels[0].hours[0]).toMatchObject({ cloud: 40, code: 95, cape: 120 });
    expect(parseLevels(body("autre"), levels)!.levels[0].hours[0].cape).toBeNull();
  });
});

const place: PrepPlace = { kind: "gpx", name: "Rosablanche", where: "", lat: 46.1, lng: 7.2, zoom: 12, source: "gpx", url: null };
const now = Date.parse("2026-12-28T10:00:00+01:00");
const main = { fileName: "trace-fictive.gpx", text: "<gpx>fictive</gpx>", demo: false };
const draft = () => {
  const outing = newDraft(place, new Date(now), "s1");
  return { ...outing, main, details: { ...outing.details, date: day } };
};
const top = (): TopRead => ({ askedAt: now, place: placeKey(place), track: trackKey(main.text), day, values: summarizeTop(calm, day, "")! });

describe("valeurs gardées avec la sortie", () => {
  it("se relisent telles quelles, et une ancienne sortie s'ouvre comme avant", () => {
    const kept = withTopRead(draft(), top());
    expect(readSavedOuting(JSON.parse(JSON.stringify(kept)))?.prep?.top).toEqual(top());
    const old = readSavedOuting(JSON.parse(JSON.stringify(draft())))!;
    expect(old.prep).not.toHaveProperty("top");
    expect(old.version).toBe(1);
    // Gardée telle quelle avec la sortie, relue champ par champ à l'affichage.
    expect(buildReview({ ...draft(), prep: { ...draft().prep!, top: { abime: true } } }, new Date(now)).top).toBeNull();
  });

  it("relit une copie gardée avant cette règle : sans origine du jour, avec sa fenêtre de nuit", () => {
    const old = JSON.parse(JSON.stringify(top()));
    delete old.values.basis;
    old.values.night.until = "04:00";
    const read = readTop(old)!;
    expect(read.values).not.toHaveProperty("basis");
    expect(read.values.night).toMatchObject({ until: "04:00" });
  });

  it("écarte une copie abîmée, sans remplacer une valeur par zéro", () => {
    expect(readTop(undefined)).toBeUndefined();
    expect(readTop({ ...top(), askedAt: "hier" })).toBeUndefined();
    expect(readTop({ ...top(), values: { ...top().values, timezone: "Nulle/Part" } })).toBeUndefined();
    expect(readTop({ ...top(), values: { ...top().values, levels: [] } })).toBeUndefined();
    const damaged = JSON.parse(JSON.stringify(top()));
    damaged.values.levels[1].temperatureMin = "-15";
    damaged.values.night.cloud = null;
    const read = readTop(damaged)!;
    expect(read.values.levels[1].temperatureMin).toBeNull();
    expect(read.values.night.cloud).toBeNull();
  });

  it("n'est pas gardée pour un lieu qui a changé pendant la lecture", () => {
    expect(withTopRead(draft(), { ...top(), place: "0.0000,0.0000" }).prep).not.toHaveProperty("top");
    expect(withTopRead(draft(), { ...top(), track: "autre" }).prep).not.toHaveProperty("top");
  });

  it("est périmée quand le lieu, la trace ou la date changent", () => {
    const kept = withTopRead(draft(), top());
    expect(topStale(kept)).toBe(false);
    expect(topStale({ ...kept, details: { ...kept.details, date: "2026-12-31" } })).toBe(true);
    expect(topStale({ ...kept, main: { ...main, text: "<gpx>autre</gpx>" } })).toBe(true);
    expect(topStale({ ...kept, main: null })).toBe(true);
    expect(topStale({ ...kept, prep: { ...kept.prep!, place: { ...place, lat: 45 } } })).toBe(true);
    // Sans date fixée, la copie dit elle-même son jour.
    expect(topStale({ ...kept, details: { ...kept.details, date: "" } })).toBe(false);
    expect(topStale({ ...kept, details: { ...kept.details, date: "" }, prep: { ...kept.prep!, period: { from: "2027-01-02", to: "2027-01-05" } } })).toBe(true);
  });

  it("se fusionne entre deux écrans sans perdre ce que l'autre a écrit", () => {
    const base = draft();
    const mine = withTopRead(base, top());
    const stored = withContent(base, "repli", { prep: { triggers: "Vent fort" } });
    const merged = mergeOutings(base, mine, stored, new Date(now).toISOString());
    expect(merged.prep).toMatchObject({ triggers: "Vent fort", top: top() });
  });

  it("apparaît dans Relire, et plus après un changement de date", () => {
    const kept = withTopRead(draft(), top());
    expect(buildReview(kept, new Date(now)).top).toEqual(top());
    const moved = buildReview({ ...kept, details: { ...kept.details, date: "2026-12-31" } }, new Date(now));
    expect(moved.top).toBeNull();
    expect(moved.toCheck.map((line) => line.id)).toContain("point-haut");
    expect(buildReview(draft(), new Date(now)).top).toBeNull();
  });
});

describe("les trous se comptent valeur par valeur", () => {
  const known = [at("2026-12-30T10:00:00+01:00"), at("2026-12-30T11:00:00+01:00")];
  const sparse = summarizeTop(forecast((time, role) => ({
    temperature: -10, freezing: 1800, cloud: 40, cape: 5, code: 3,
    ...(known.includes(time) ? { wind: 20, gusts: 40 } : {}),
    ...(role === "low" && !known.includes(time) ? { code: null, cape: null, freezing: null } : {}),
  })), day, "")!;

  it("un vent présent 2 h sur 24 n'est pas un maximum complet", () => {
    const top = sparse.levels[1];
    expect(top).toMatchObject({ expected: 24, missing: 0, gustMissing: 22, feelsMissing: 22, freezingMissing: 0, codeMissing: 0, capeMissing: 0 });
    expect(sparse.levels[0]).toMatchObject({ freezingMissing: 22, codeMissing: 22, capeMissing: 22 });
  });

  it("la nuit compte ses trous d'isotherme et de nuages à part de la température", () => {
    const night = summarizeTop(forecast(() => ({ temperature: -10 })), day, "")!.night;
    expect(night).toMatchObject({ missing: 0, freezingMissing: 13, cloudMissing: 13, expected: 13 });
  });

  it("une copie sans ces comptes n'est pas lue comme complète", () => {
    const damaged = JSON.parse(JSON.stringify(top()));
    delete damaged.values.levels[1].gustMissing;
    expect(readTop(damaged)).toBeUndefined();
  });
});

describe("la nuit suit le passage au point haut", () => {
  const long = (from: string, hours: number): LevelsForecast => {
    const stamps = Array.from({ length: hours }, (_, i) => at(from) + i * HOUR);
    return { timezone: zone, times: stamps, levels: levels.map((level) => ({ level, cell: level, hours: stamps.map(() => ({ ...empty, temperature: -5 })) })) };
  };
  const data = long("2026-12-29T00:00:00+01:00", 144);
  const night = (start: string, days: number[], late: number) => summarizeTop(data, day, start, { days, late })!.night;

  it("un passage après 6 h ne coupe rien, même avec un départ à 1 h", () => {
    expect(night("01:00", [0, 0], 7 * 60)).toMatchObject({ from: at("2026-12-29T18:00:00+01:00"), to: at("2026-12-30T06:00:00+01:00"), until: "06:00" });
    expect(night("01:00", [0, 0], 5 * 60).cut).toBeUndefined();
  });

  it("un passage dont la borne tardive est avant 6 h arrête la nuit à cette borne", () => {
    expect(night("01:00", [0, 0], 150)).toMatchObject({ to: at("2026-12-30T03:30:00+01:00"), until: "03:30", cut: true, expected: 10 });
  });

  it("un passage le lendemain ou autour de minuit prend la nuit qui précède la borne tardive", () => {
    expect(night("23:00", [1, 1], 10 * 60)).toMatchObject({ from: at("2026-12-30T18:00:00+01:00"), to: at("2026-12-31T06:00:00+01:00"), until: "06:00" });
    expect(night("22:00", [0, 1], 150)).toMatchObject({ from: at("2026-12-30T18:00:00+01:00"), to: at("2026-12-31T00:30:00+01:00"), until: "00:30", cut: true });
  });


  it("compte juste la nuit du changement d'heure", () => {
    const spring = summarizeTop(long("2027-03-27T00:00:00+01:00", 72), "2027-03-28", "")!;
    expect(spring.night).toMatchObject({ expected: 12, missing: 0 });
    expect(spring.levels[1]).toMatchObject({ expected: 23, missing: 0 });
  });

  it("dit les jours d'une longue sortie qui ne sont pas couverts", () => {
    expect(uncoveredDays({ shown: [day], outing: day, days: 1 })).toBeNull();
    expect(uncoveredDays({ shown: ["2026-12-31"], outing: "2026-12-31", days: 3 })).toEqual(["2027-01-01", "2027-01-02"]);
    expect(uncoveredDays({ shown: ["2026-12-31", "2027-01-01"], outing: "2026-12-31", days: 2 })).toBeNull();
  });
});

describe("le jour montré est celui du passage au point haut", () => {
  const stamps = Array.from({ length: 96 }, (_, i) => at("2026-12-29T00:00:00+01:00") + i * HOUR);
  const next = at("2026-12-31T00:00:00+01:00");
  const data: LevelsForecast = {
    timezone: zone, times: stamps,
    levels: levels.map((level) => ({ level, cell: level, hours: stamps.map((time) => ({ ...empty, temperature: time >= next ? -20 : -5, code: time === next ? 95 : 3 })) })),
  };
  const passing = (...days: number[]) => ({ days });

  it("sans passage estimé : le jour du départ, même à 18 h ou après", () => {
    const read = summarizeTop(data, day, "18:00")!;
    expect(read).toMatchObject({ day, basis: "depart" });
    expect(read).not.toHaveProperty("more");
  });

  it("avec un passage : son jour, et les deux quand la fourchette passe minuit, sans les fusionner", () => {
    expect(summarizeTop(data, day, "18:00", passing(0, 0))).toMatchObject({ day, basis: "passage" });
    expect(summarizeTop(data, day, "23:00", passing(1, 1))).toMatchObject({ day: "2026-12-31", basis: "passage" });
    const across = summarizeTop(data, day, "23:00", passing(0, 1))!;
    expect(across.day).toBe(day);
    expect(across.levels[1]).toMatchObject({ temperatureMin: -5, temperatureMax: -5 });
    expect(across.storm.hours).toEqual([]);
    expect(across.more).toHaveLength(1);
    expect(across.more![0]).toMatchObject({ day: "2026-12-31", storm: { hours: [{ time: next, code: 95 }] } });
    expect(across.more![0].levels[1]).toMatchObject({ temperatureMin: -20 });
  });

  it("un second jour hors de la prévision reste dit, sans valeur", () => {
    const short = summarizeTop(forecast(() => ({ temperature: -5 })), day, "23:00", passing(0, 1))!;
    expect(short.more![0].levels[1]).toMatchObject({ missing: 24, temperatureMin: null });
    expect(summarizeTop(forecast(() => ({})), "2027-01-05", "23:00", passing(0, 1))).toBeNull();
  });

  it("un orage le second jour fait apparaître la fiche et se relit avec la copie", () => {
    const values = summarizeTop(data, day, "23:00", passing(0, 1))!;
    expect(readTop(JSON.parse(JSON.stringify({ ...top(), values })))?.values).toEqual(values);
  });

  /* Dix points à 1 km, de 1 500 à 3 300 m : plusieurs heures de montée. */
  const climb = { fileName: "t.gpx", demo: false, text: `<?xml version="1.0"?><gpx version="1.1" creator="test"><trk><trkseg>${Array.from({ length: 10 }, (_, i) => `<trkpt lat="${46 + i * 0.009}" lon="7"><ele>${1500 + i * 200}</ele></trkpt>`).join("")}</trkseg></trk></gpx>` };
  const planned = (start: string) => {
    const outing = { ...draft(), main: climb, timing: { ...draft().timing, start } };
    const values = summarizeTop(data, day, start, highPassage(outing))!;
    return withTopRead(outing, { ...top(), track: trackKey(climb.text), values });
  };

  it("la copie est ancienne quand la vitesse, la pause, le départ, la trace ou l'activité déplacent le jour", () => {
    const kept = planned("08:00");
    expect(readTop(kept.prep!.top)!.values).toMatchObject({ day, basis: "passage" });
    expect(topStale(kept)).toBe(false);
    expect(topStale({ ...kept, timing: { ...kept.timing, start: "22:00" } })).toBe(true);
    expect(topStale({ ...kept, timing: { ...kept.timing, pace: { ...kept.timing.pace, ascentMH: "50" } } })).toBe(true);
    expect(topStale({ ...kept, timing: { ...kept.timing, pause: "720" } })).toBe(true);
    const night = planned("22:00");
    expect(readTop(night.prep!.top)!.values.day).toBe("2026-12-31");
    expect(topStale(night)).toBe(false);
    // Sans départ, le passage n'est plus estimé : le jour redevient celui du départ.
    expect(topStale({ ...night, timing: { ...night.timing, start: "" } })).toBe(true);
  });
});

describe("ce que l'étape montre", () => {
  const data = forecast(() => ({ temperature: -5 }));
  const stored = () => top();

  it("un jour non couvert ne laisse pas sa mention sur un jour couvert", () => {
    const off = viewTop({ live: data, day: "2027-01-05", start: "", stored: null });
    expect(off).toMatchObject({ values: null, uncovered: true });
    expect(viewTop({ live: data, day, start: "", stored: null })).toMatchObject({ uncovered: false });
    expect(viewTop({ live: null, day: "2027-01-05", start: "", stored: stored() })).toMatchObject({ uncovered: false });
  });

  it("sans étage haut, le milieu n'est jamais montré comme point haut", () => {
    const damaged = JSON.parse(JSON.stringify(top()));
    damaged.values.levels[1].role = "mid";
    expect(readTop(damaged)).toBeUndefined();
    const lowOnly = { ...data, levels: [data.levels[0]] };
    expect(summarizeTop(lowOnly, day, "")).toBeNull();
  });
});

describe("copie ancienne dans Relire", () => {
  it("demande de revoir une copie de plus de trois heures tant que la sortie n'est pas faite", () => {
    const kept = withTopRead(draft(), top());
    const later = new Date(now + 4 * 3_600_000);
    expect(buildReview(kept, new Date(now)).toCheck.map((line) => line.id)).not.toContain("point-haut-ancien");
    expect(buildReview(kept, later).toCheck.map((line) => line.id)).toContain("point-haut-ancien");
    expect(buildReview({ ...kept, status: "faite", done: { on: day, note: "" } }, later).toCheck).toEqual([]);
  });
});
