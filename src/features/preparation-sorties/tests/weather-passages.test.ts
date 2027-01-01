import { describe, expect, it } from "vitest";
import type { Level, LevelHour, LevelsForecast } from "@/features/meteo-avalanches/meteo/logique/levels";
import { highPassage } from "@/features/preparation-sorties/logique/parcours/high-passage";
import { newDraft } from "@/features/preparation-sorties/logique/parcours/draft";
import type { PrepPlace } from "@/features/preparation-sorties/logique/parcours/prep";
import { isLate, LINES_MAX, lineName, lineText, passagesKey, passagesNeed, readPassages, type PassageLine, type Passages } from "@/features/preparation-sorties/logique/parcours/passages-stored";
import { buildPassages, nearestLevel, passageHours } from "@/features/preparation-sorties/logique/parcours/weather-passages";
import { mergeOutings } from "@/features/preparation-sorties/logique/sortie/merge";
import { readSavedOuting, type SavedOuting } from "@/features/preparation-sorties/logique/sortie/saved";

const at = (iso: string) => Date.parse(iso) / 1000;
const HOUR = 3600;
const day = "2027-01-12";
const place = { name: "Lieu fictif", lat: 45, lng: 6 } as PrepPlace;

/** Un point tous les kilomètres environ. */
const gpx = (elevations: (number | null)[]) =>
  `<?xml version="1.0"?><gpx version="1.1" creator="test"><trk><trkseg>${elevations
    .map((ele, i) => `<trkpt lat="${(45 + i * 0.009).toFixed(4)}" lon="6">${ele === null ? "" : `<ele>${ele}</ele>`}</trkpt>`)
    .join("")}</trkseg></trk></gpx>`;
const climb = [1500, 1800, 2100, 2400, 2700, 3000, 3336, 2800, 2200];

function outing({ elevations = climb as (number | null)[], date = day, days = "", start = "08:00", points = [[3, "Refuge fictif"], [6, "Sommet fictif"]] as [number, string][], nights = [] as string[], dayStarts = [] as string[], pause = "" } = {}): SavedOuting {
  const draft = newDraft(place, new Date("2027-01-10T10:00:00Z"), "s1");
  return {
    ...draft,
    main: { text: gpx(elevations), fileName: "trace-fictive.gpx", demo: false } as SavedOuting["main"],
    details: { ...draft.details, date, days },
    timing: { ...draft.timing, start, pause },
    checkpoints: points.map(([index, name], i) => ({ id: `ajout-${i + 1}`, index, name, origin: "ajout" as const })),
    nights,
    dayStarts,
  };
}

const levels: Level[] = [
  { role: "low", lat: 45, lng: 6, elevation: 1500 },
  { role: "mid", lat: 45.027, lng: 6, elevation: 2400 },
  { role: "high", lat: 45.054, lng: 6, elevation: 3336 },
];
const empty: LevelHour = { temperature: null, wind: null, gusts: null, precipitation: null, snowfall: null, freezing: null, snowDepth: null, cloud: null, code: null, cape: null };
const calm: Partial<LevelHour> = { temperature: -5, wind: 20, gusts: 40, precipitation: 0, snowfall: 0, code: 3 };
function forecast(write: (time: number, role: Level["role"]) => Partial<LevelHour> = () => calm, from = "2027-01-11T00:00:00+01:00", length = 7 * 24): LevelsForecast {
  const times = Array.from({ length }, (_, i) => at(from) + i * HOUR);
  return { timezone: "Europe/Zurich", times, levels: levels.map((level) => ({ level, cell: { lat: level.lat, lng: level.lng }, hours: times.map((time) => ({ ...empty, ...write(time, level.role) })) })) };
}
const built = (of: SavedOuting, data = forecast()): Passages => {
  const found = buildPassages(of, data);
  if (found.status !== "ok") throw new Error(found.status);
  return found.passages;
};
const names = (passages: Passages) => passages.lines.map((line) => line.name);

describe("plages de passage", () => {
  const h = (clock: string) => at(`2027-01-12T${clock}:00+01:00`);
  it("instants de l'heure pleine d'avant à celle d'après, cumuls de l'heure suivante", () => {
    // Avis : 9 h 20 à 11 h 45, instants de 9 h à 12 h, cumuls et rafales de 10, 11 et 12 h.
    expect(passageHours(h("09:20"), h("11:45"))).toEqual({ from: h("09:00"), to: h("12:00"), end: h("12:00") });
  });
  it("une heure pile sans durée garde un instant, et l'heure qui suit pour les cumuls", () => {
    expect(passageHours(h("09:00"), h("09:00"))).toEqual({ from: h("09:00"), to: h("09:00"), end: h("10:00") });
  });
  it("a = b hors de l'heure pile", () => {
    expect(passageHours(h("09:20"), h("09:20"))).toEqual({ from: h("09:00"), to: h("10:00"), end: h("10:00") });
  });
  it("passe minuit", () => {
    expect(passageHours(h("23:50"), h("23:50") + 30 * 60)).toEqual({ from: h("23:00"), to: at("2027-01-13T01:00:00+01:00"), end: at("2027-01-13T01:00:00+01:00") });
  });
});

describe("fuseaux non entiers", () => {
  /** Les heures de la prévision sont des heures locales : à Katmandou, elles tombent au quart d'heure UTC. */
  it.each([["Asia/Kathmandu", "+05:45"], ["Asia/Kolkata", "+05:30"]])("%s : les plages suivent les heures de la prévision", (zone, offset) => {
    const data = { ...forecast(() => calm, `2027-01-11T00:00:00${offset}`), timezone: zone };
    const found = built(outing({ start: "08:20" }), data);
    expect(found.lines.every((line) => line.values !== null && !line.gap)).toBe(true);
    expect(found.lines[0]).toMatchObject({ from: at(`${day}T08:00:00${offset}`), to: at(`${day}T09:00:00${offset}`) });
  });
});

describe("valeurs sur la plage", () => {
  const data = forecast((time, role) => {
    const hour = (time - at("2027-01-12T00:00:00+01:00")) / HOUR;
    return role === "low" ? { temperature: hour, wind: hour * 2, gusts: hour * 3, precipitation: hour === 8 ? 9 : hour === 9 ? 1.5 : 0, snowfall: hour === 9 ? 1.2 : 0, code: hour === 8 ? 95 : 3 } : calm;
  });
  it("le départ lit ses instants à l'heure, et les cumuls sur l'heure qui suit", () => {
    const [start] = built(outing(), data).lines;
    expect(start).toMatchObject({ name: "Départ", day: 1, a: at("2027-01-12T08:00:00+01:00"), from: at("2027-01-12T08:00:00+01:00"), to: at("2027-01-12T08:00:00+01:00") });
    // L'heure notée 8 h porte la pluie et l'orage de 7 à 8 h : ils ne sont pas lus.
    expect(start.values).toEqual({ tMin: 8, tMax: 8, wind: 16, gust: 27, rain: 1.5, snow: 1.2, storm: 0 });
    expect(start.holes).toEqual({ t: 0, w: 0, g: 0, p: 0, s: 0, c: 0 });
  });
  it("le plus fort en une heure, jamais une somme", () => {
    const wet = built(outing(), forecast(() => ({ ...calm, precipitation: 2, snowfall: 0.5 })));
    const line = wet.lines.at(-1)!;
    expect(line.to - line.from).toBeGreaterThan(0);
    expect(line.values).toMatchObject({ rain: 2, snow: 0.5 });
  });
  it("les trous sont comptés, l'orage non fourni reste non fourni", () => {
    const holes = built(outing(), forecast(() => ({ temperature: -1 }))).lines[0];
    expect(holes.values).toMatchObject({ wind: null, gust: null, rain: null, snow: null, storm: null });
    expect(holes.holes).toEqual({ t: 0, w: 1, g: 1, p: 1, s: 1, c: 1 });
  });
  it("orage, et orage avec grêle", () => {
    const storm = (code: number) => built(outing(), forecast(() => ({ ...calm, code }))).lines[0].values!.storm;
    expect([storm(95), storm(96), storm(97), storm(99), storm(3)]).toEqual([95, 96, 95, 96, 0]);
  });
  it("hors de la prévision, même en partie : aucune valeur", () => {
    const short = built(outing(), forecast(() => calm, "2027-01-11T00:00:00+01:00", 24 + 10));
    expect(short.lines[0].values).not.toBeNull();
    const last = short.lines.at(-1)!;
    expect(last).toMatchObject({ gap: "hors", values: null });
  });
  it("point sans altitude : aucune valeur", () => {
    const blind = built(outing({ elevations: [1500, 1800, 2100, null, 2700, 3000, 3336, 2800, 2200] })).lines[1];
    expect(blind).toMatchObject({ name: "Refuge fictif", alt: null, gap: "altitude", values: null, level: null });
  });
});

describe("étage lu", () => {
  it("le plus proche en altitude, le plus haut à égalité", () => {
    const pick = (altitude: number) => nearestLevel(forecast().levels, altitude).level.role;
    expect([pick(1500), pick(1949), pick(1950), pick(2868), pick(9000)]).toEqual(["low", "low", "mid", "high", "high"]);
  });
  it("distance à vol d'oiseau entre le point et l'étage lu", () => {
    const [start, refuge] = built(outing()).lines;
    expect(start.away).toBe(0);
    expect(refuge.away).toBeLessThan(100);
    const end = built(outing()).lines.at(-1)!;
    expect(end.level!.role).toBe("mid");
    expect(end.away).toBeGreaterThan(4900);
  });
});

describe("heures", () => {
  it("la ligne du point haut donne l'heure du passage estimé au point haut", () => {
    for (const activity of ["", "ski", "randonnee"] as const) {
      const of = { ...outing(), rating: { ...outing().rating, activity } };
      const high = built(of).lines.find((line) => line.name === "Sommet fictif")!;
      const clock = (unix: number) => new Intl.DateTimeFormat("fr-FR", { timeZone: "Europe/Zurich", hour: "numeric", minute: "2-digit" }).format(unix * 1000).replace(/^0/, "").replace(":", " h ");
      const passage = highPassage(of)!;
      expect(passage.when).toContain(clock(high.b));
      expect(passage.when).toContain(clock(high.a));
    }
  });
  it("garde le départ noté, et arrondit les passages à 5 minutes comme l'horaire", () => {
    const [start, ...others] = built(outing({ start: "08:02" })).lines;
    expect(start.a).toBe(at(`${day}T08:02:00+01:00`));
    expect(others.every((line) => line.a % 300 === 0 && line.b % 300 === 0)).toBe(true);
  });
  it.each([
    ["mars", "2027-03-28", "2027-03-28T01:00:00+01:00"],
    ["octobre", "2027-10-31", "2027-10-31T01:00:00+02:00"],
  ])("changement d'heure de %s : les durées sont écoulées", (_, date, departure) => {
    const lines = built(outing({ date, start: "01:00" }), forecast(() => calm, `${date.slice(0, 8)}${Number(date.slice(8)) - 1}T00:00:00Z`, 72)).lines;
    const flat = built(outing({ start: "08:00" })).lines;
    expect(lines[0].a).toBe(at(departure));
    expect(lines.map((line) => line.b - lines[0].b)).toEqual(flat.map((line) => line.b - flat[0].b));
    expect(lines.at(-1)!.values).not.toBeNull();
  });
});

describe("plusieurs jours", () => {
  const trip = (extra: Parameters<typeof outing>[0] = {}) => outing({ days: "2", nights: ["ajout-1"], dayStarts: ["07:00", "06:00"], ...extra });
  it("une nuit donne deux lignes : l'arrivée, puis le départ du lendemain", () => {
    const { lines, unstarted } = built(trip());
    expect(unstarted).toEqual([]);
    expect(lines.map((line) => [line.day, line.name])).toEqual([[1, "Départ"], [1, "Refuge fictif"], [2, "Départ · Refuge fictif"], [2, "Sommet fictif"], [2, "Arrivée"]]);
    expect(lines[0].a).toBe(at("2027-01-12T07:00:00+01:00"));
    expect(lines[2].a).toBe(at("2027-01-13T06:00:00+01:00"));
    // Les durées du jour 2 partent de son départ.
    expect(lines[3].a).toBeGreaterThan(lines[2].a);
    expect(lines[3].a - lines[2].a).toBeLessThan(6 * HOUR);
  });
  it("départ non noté : aucune heure pour ce jour, aucun report", () => {
    const found = built(trip({ dayStarts: ["07:00"] }));
    expect(found.unstarted).toEqual([2]);
    expect(found.lines.map((line) => line.day)).toEqual([1, 1]);
  });
  it("arrivée après minuit", () => {
    const { lines } = built(trip({ dayStarts: ["23:00", "06:00"] }));
    expect(lines[1].b).toBeGreaterThan(at("2027-01-13T00:00:00+01:00"));
    expect(lines[1].day).toBe(1);
    expect(lines[2].a).toBe(at("2027-01-13T06:00:00+01:00"));
  });
  it("sans toutes les nuits : aucune heure", () => {
    expect(passagesNeed(trip({ nights: [] }))).toBe("no-nights");
    expect(passagesNeed(trip({ days: "3" }))).toBe("no-nights");
    expect(buildPassages(trip({ nights: [] }), forecast()).status).toBe("no-nights");
  });
});

describe("ce qui manque", () => {
  it("date, départ, horaire, jours illisibles", () => {
    expect(passagesNeed(outing())).toBeNull();
    expect(passagesNeed(outing({ date: "" }))).toBe("no-date");
    expect(passagesNeed(outing({ start: "" }))).toBe("no-start");
    expect(passagesNeed(outing({ days: "zz" }))).toBe("no-days");
    expect(buildPassages(outing({ pause: "abc" }), forecast()).status).toBe("no-schedule");
  });
  it("une allure ou une pause impossibles se voient sans relire la trace", () => {
    const base = outing();
    expect(passagesNeed(outing({ pause: "abc" }))).toBe("no-schedule");
    expect(passagesNeed({ ...base, timing: { ...base.timing, pace: { ...base.timing.pace, ascentMH: "9" } } })).toBe("no-schedule");
    expect(passagesNeed(outing({ date: "2027-13-01" }))).toBe("no-date");
  });
  it("sans point intermédiaire : départ et arrivée", () => {
    expect(names(built(outing({ points: [] })))).toEqual(["Départ", "Arrivée"]);
  });
  it("les points sont dans l'ordre du parcours, et bornés en gardant l'arrivée", () => {
    const long = Array.from({ length: 150 }, (_, i) => 1500 + i * 5);
    const points = Array.from({ length: 130 }, (_, i): [number, string] => [i + 1, `Point ${i + 1}`]).reverse();
    const found = built(outing({ elevations: long, points }), forecast(() => calm, "2027-01-11T00:00:00+01:00", 10 * 24));
    expect(found.lines).toHaveLength(LINES_MAX);
    expect(found.more).toBe(132 - LINES_MAX);
    expect(names(found).slice(0, 2)).toEqual(["Départ", "Point 1"]);
    expect(names(found).at(-1)).toBe("Arrivée");
  });
});

describe("signature", () => {
  const key = passagesKey(outing());
  const base = outing();
  it.each([
    ["la date", outing({ date: "2027-01-13" })],
    ["le nombre de jours", outing({ days: "2" })],
    ["le départ", outing({ start: "09:00" })],
    ["la pause", outing({ pause: "30" })],
    ["l'allure", { ...base, timing: { ...base.timing, pace: { ...base.timing.pace, ascentMH: "400" } } }],
    ["l'activité", { ...base, rating: { ...base.rating, activity: "ski" as const } }],
    ["la place d'un point", outing({ points: [[2, "Refuge fictif"], [6, "Sommet fictif"]] })],
    ["un point de plus", outing({ points: [[3, "Refuge fictif"], [6, "Sommet fictif"], [7, "Col fictif"]] })],
  ])("%s la change", (_, changed) => {
    expect(passagesKey(changed)).not.toBe(key);
  });
  it("les nuits et les départs des jours suivants la changent", () => {
    const trip = outing({ days: "2", nights: ["ajout-1"], dayStarts: ["07:00", "06:00"] });
    expect(passagesKey({ ...trip, nights: ["ajout-2"] })).not.toBe(passagesKey(trip));
    expect(passagesKey({ ...trip, dayStarts: ["07:00", "05:00"] })).not.toBe(passagesKey(trip));
  });
  it("le nom d'un point ne la change pas, ni une nuit ou un départ de jour sur une seule journée", () => {
    expect(passagesKey(outing({ points: [[3, "Autre nom"], [6, "Sommet fictif"]] }))).toBe(key);
    expect(passagesKey(outing({ nights: ["ajout-1"], dayStarts: ["", "05:00"] }))).toBe(key);
  });
  it("est celle de la copie calculée", () => {
    expect(built(base).key).toBe(key);
  });
});

describe("copie gardée", () => {
  const kept = built(outing({ days: "2", nights: ["ajout-1"], dayStarts: ["07:00"] }));
  const stored = (value: unknown) => readPassages(JSON.parse(JSON.stringify(value)));
  it("se relit telle quelle", () => {
    expect(stored(kept)).toEqual(kept);
  });
  it("une copie d'avant n'en a pas", () => {
    expect(readPassages(undefined)).toBeUndefined();
  });
  it.each([
    ["sans trous comptés", { holes: undefined }],
    ["un compte de trous de neige absent", { holes: { t: 0, w: 0, g: 0, p: 0, c: 0 } }],
    ["une valeur absente", { values: { tMin: 1, tMax: 2, wind: 3, gust: 4, rain: 0, snow: 0 } }],
    ["une heure abîmée", { a: "9 h" }],
    ["sans étage lu", { level: null }],
    ["un code d'orage inconnu", { values: { tMin: 1, tMax: 2, wind: 3, gust: 4, rain: 0, snow: 0, storm: 42 } }],
  ])("%s : rien n'est montré", (_, patch) => {
    expect(stored({ ...kept, lines: [{ ...kept.lines[0], ...patch }, ...kept.lines.slice(1)] })).toBeUndefined();
  });
  const first = (patch: object) => ({ ...kept, lines: [{ ...kept.lines[0], ...patch }, ...kept.lines.slice(1)] });
  it.each([
    ["une date qui n'existe pas", { ...kept, date: "2027-13-01" }],
    ["un nombre de jours énorme", { ...kept, days: 1e10 }],
    ["zéro jour", { ...kept, days: 0, lines: [], unstarted: [] }],
    ["des jours non entiers", { ...kept, days: 1.5 }],
    ["plus de jours que permis", { ...kept, days: 31, unstarted: Array.from({ length: 30 }, (_, i) => i + 2) }],
    ["aucune ligne et aucun jour sans départ", { ...kept, lines: [], unstarted: [] }],
    ["un jour sans ligne ni départ manquant", { ...kept, unstarted: [] }],
    ["un jour de ligne énorme", first({ day: 1e12 })],
    ["un jour de ligne hors de la sortie", first({ day: 3 })],
    ["un jour sans départ hors de la sortie", { ...kept, unstarted: [2, 7] }],
    ["une heure énorme", first({ a: 1e20, b: 1e20, from: 1e20, to: 1e20 })],
    ["des heures dans le désordre", first({ a: kept.lines[0].to + 7200 })],
    ["une prévision qui finit avant de commencer", first({ to: kept.lines[0].from - 3600 })],
  ])("%s : rien n'est montré", (_, value) => {
    expect(stored(value)).toBeUndefined();
  });
  it("une copie bornée se relit, même si un jour n'y a plus de ligne", () => {
    expect(stored({ ...kept, days: 3, unstarted: [2], more: 4 })).toBeDefined();
  });
  it("trop de lignes, ou sans signature : rien", () => {
    expect(stored({ ...kept, lines: Array.from({ length: LINES_MAX + 1 }, () => kept.lines[0]) })).toBeUndefined();
    expect(stored({ ...kept, key: undefined })).toBeUndefined();
    expect(stored({ ...kept, timezone: "Nulle/Part" })).toBeUndefined();
  });
  it("suit la sortie à la relecture et à la fusion entre deux fenêtres", () => {
    const base = outing();
    const mine = { ...base, prep: { ...base.prep!, top: { askedAt: 1, passages: kept } } };
    const other = { ...base, savedAt: "2027-01-10T11:00:00.000Z", title: "Autre titre" };
    for (const result of [readSavedOuting(JSON.parse(JSON.stringify(mine)))!, mergeOutings(base, mine, other, "2027-01-10T12:00:00.000Z")]) {
      expect(readPassages((result.prep!.top as { passages: unknown }).passages)).toEqual(kept);
    }
  });
});

describe("phrases d'un point", () => {
  const base = built(outing());
  const line = (patch: Partial<PassageLine> = {}): PassageLine => ({ ...base.lines[0], ...patch });
  /** Les espaces insécables rendus ordinaires, pour lire les phrases. */
  const plain = (text: string) => text.replace(/[\u00a0\u202f]/g, " ");
  const text = (patch: Partial<PassageLine> = {}) => {
    const { time, note, values, detail } = lineText(line(patch), base);
    return { time: plain(time), note: note && plain(note), values: Object.fromEntries(values.map((row) => [row.label, plain(row.value)])), labels: values.map((row) => row.label), detail: plain(detail) };
  };
  const hours = { from: base.lines[0].from, to: base.lines[0].from + 3 * HOUR };

  it("l'heure, les valeurs dans l'ordre, puis d'où elles sont lues", () => {
    expect(text()).toMatchObject({
      time: "Départ noté : 8 h.",
      note: undefined,
      labels: ["Température", "Vent", "Rafales", "Précipitations", "Orage"],
      values: {
        Température: "à −5 °C",
        Vent: "jusqu’à 20 km/h",
        Rafales: "jusqu’à 40 km/h",
        Précipitations: "jusqu’à 0 mm en une heure",
        Orage: "Aucun orage annoncé par ce modèle sur ces heures.",
      },
      detail: "Prévision de 8 h à 9 h. Lue au point bas de ta trace, à 1 500 m, la même altitude que ce point.",
    });
  });
  it("hors du départ, le passage est dit estimé", () => {
    expect(text({ base: "", b: base.lines[0].a + 600, to: base.lines[0].a + HOUR }).time).toBe("Passage estimé entre 8 h et 8 h 10.");
    expect(text({ base: "Arrivée" }).time).toBe("Passage estimé vers 8 h.");
  });
  it("à 300 m la température et la neige sont montrées, à 301 m non", () => {
    const values = { ...base.lines[0].values!, snow: 1.5, rain: 2 };
    const near = text({ alt: 1800, values });
    expect(near.values).toMatchObject({ Température: "à −5 °C", Précipitations: "jusqu’à 2 mm en une heure", "Neige fraîche": "jusqu’à 1,5 cm en une heure" });
    expect(near.detail).toContain("Ce point est à 1 800 m : 300 m plus haut.");
    const far = text({ alt: 1199, values });
    expect(far.values.Température).toBe("non montrée, l’altitude lue est trop différente (plus de 300 m).");
    expect(far.labels).not.toContain("Neige fraîche");
    expect(far.detail).toContain("301 m plus bas.");
    expect(far.values.Rafales).toBe("jusqu’à 40 km/h");
  });
  it("la neige : ses trous sont comptés, et son absence dite", () => {
    const values = base.lines[0].values!;
    const holes = { t: 0, w: 0, g: 0, p: 0, s: 2, c: 0 };
    expect(text({ ...hours, values: { ...values, snow: null }, holes: { ...holes, s: 3 } }).values["Neige fraîche"]).toBe("non fournie");
    expect(text({ ...hours, values: { ...values, snow: 0 }, holes }).values["Neige fraîche"]).toBe("jusqu’à 0 cm en une heure (2 h sans valeur sur 3)");
    expect(text({ ...hours, values: { ...values, snow: 1 }, holes }).values["Neige fraîche"]).toBe("jusqu’à 1 cm en une heure (2 h sans valeur sur 3)");
    expect(text({ values: { ...values, snow: 0 } }).labels).not.toContain("Neige fraîche");
    expect(text({ alt: 1199, values: { ...values, snow: null } }).labels).not.toContain("Neige fraîche");
  });
  it("la distance s'écrit dès 2 km", () => {
    expect(text({ away: 1999 }).detail).not.toContain("vol d’oiseau");
    expect(text({ away: 2000 }).detail).toContain("Lue à 2 km de ce point, à vol d’oiseau.");
  });
  it("trous comptés, valeurs non fournies avec leurs accords", () => {
    const found = text({ ...hours, values: { tMin: -6, tMax: -2, wind: 30, gust: null, rain: null, snow: 0, storm: null }, holes: { t: 1, w: 0, g: 3, p: 3, s: 0, c: 3 } });
    expect(found.values).toMatchObject({ Température: "de −6 à −2 °C (1 h sans valeur sur 4)", Vent: "jusqu’à 30 km/h", Rafales: "non fournies", Précipitations: "non fournies", Orage: "non fourni" });
    const none = text({ values: { tMin: null, tMax: null, wind: null, gust: 1, rain: 0, snow: 0, storm: 0 } });
    expect(none.values).toMatchObject({ Température: "non fournie", Vent: "non fourni" });
  });
  it("orage et grêle en gras, sans plus", () => {
    const storm = (code: 95 | 96 | 0) => lineText(line({ values: { ...base.lines[0].values!, storm: code } }), base).values.at(-1)!;
    expect(storm(95)).toMatchObject({ value: "Orage annoncé par ce modèle.", strong: true });
    expect(storm(96)).toMatchObject({ value: "Orage avec grêle annoncé par ce modèle.", strong: true });
    expect(storm(0).strong).toBeFalsy();
  });
  it("hors prévision, sans altitude : aucune valeur", () => {
    expect(text({ gap: "hors", values: null })).toMatchObject({ note: "Hors de la prévision.", labels: [], detail: "" });
    expect(text({ gap: "altitude", alt: null })).toMatchObject({ note: "Ce point n’a pas d’altitude : aucune valeur.", labels: [] });
  });
  it("aucun nombre ne se sépare de son unité", () => {
    const parts = lineText(line({ alt: 1900, away: 4200, values: { ...base.lines[0].values!, snow: 1 }, ...hours, holes: { t: 1, w: 1, g: 1, p: 1, s: 1, c: 1 }, a: base.lines[0].a + 600, b: base.lines[0].a + 900 }), base);
    const all = [parts.time, ...parts.values.map((row) => row.value), parts.detail].join(" | ");
    expect(all).not.toMatch(/\d (m|km|h|°C|mm|cm|km\/h)\b|\d (°C)| h \d/);
  });
  it("une heure d'un autre jour porte sa date", () => {
    expect(text({ base: "", b: at("2027-01-13T00:20:00+01:00") }).time).toBe("Passage estimé entre 8 h et 0 h 20 le mercredi 13 janvier.");
  });
  it("lointain au-delà de 78 h après la lecture", () => {
    const read = (line().b - 78 * HOUR) * 1000;
    expect(isLate(line(), read)).toBe(false);
    expect(isLate(line(), read - 1000)).toBe(true);
  });
  it("le nom courant du point, sinon le nom gardé", () => {
    expect(lineName(base.lines[1], [{ id: "ajout-1", index: 3, name: "Nouveau nom", origin: "ajout" }])).toBe("Nouveau nom");
    expect(lineName(base.lines[1], [])).toBe("Refuge fictif");
    expect(lineName(base.lines[0], [])).toBe("Départ");
  });
});
