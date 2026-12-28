import { readFileSync } from "node:fs";
import { describe, expect, it, vi } from "vitest";
import { askVigilances } from "@/features/vigilances/donnees/vigilance";
import { createWarningsRelay } from "@/features/vigilances/donnees/vigilance-server";
import contours from "@/features/vigilances/donnees/departements.json";
import { departmentsAt, sampled, type Department } from "@/features/vigilances/logique/departments";
import { areaKey, parseCap, parseFeed, type Warning } from "@/features/vigilances/logique/vigilance";
import { hasStrong, reaches, warningsFor } from "@/features/vigilances/logique/warnings";

const fixture = (name: string) => readFileSync(`tests/fixtures/network/meteoalarm-france-${name}-2026-12-28.xml`, "utf8");
/** Réponses réelles de MeteoAlarm lues le 28/12/2026, le flux réduit à trois entrées. */
const ATOM = fixture("atom-enregistre");
const YELLOW = fixture("cap-jaune-enregistre");
const LIFTED = fixture("cap-leve-titre-jaune-enregistre");
const NOW = Date.parse("2026-12-28T16:30:00+01:00");
const departments = contours.departments as Department[];

describe("le flux", () => {
  it("garde les avis en cours, avec leur adresse, et écarte l'avis expiré", () => {
    const feed = parseFeed(ATOM, NOW)!;
    expect(feed.updatedAt).toBe(Date.parse("2026-12-28T15:06:33.227Z"));
    expect(feed.entries.map(({ area }) => area)).toEqual(["Vaucluse", "Bouches-du-Rhône"]);
    expect(feed.entries[0].url).toMatch(/^https:\/\/feeds\.meteoalarm\.org\/api\/v1\/warnings\/feeds-france\//);
  });

  it("écarte un niveau vert et une annulation ; refuse ce qui n'est pas le flux", () => {
    for (const changed of [ATOM.replaceAll(">Moderate<", ">Minor<"), ATOM.replaceAll(">Alert</cap:message_type>", ">Cancel</cap:message_type>")]) {
      expect(parseFeed(changed, NOW)!.entries).toEqual([]);
    }
    for (const bad of ["", "<html></html>", "<feed>", "{}"]) expect(parseFeed(bad, NOW)).toBeNull();
  });
});

describe("un avis", () => {
  it("se lit avec son niveau, ses départements, ses heures et les textes du service", () => {
    expect(parseCap(YELLOW, NOW)).toMatchObject({
      level: 2, type: 1, areas: ["Bouches-du-Rhône", "Vaucluse"], sender: "METEO-FRANCE",
      sent: Date.parse("2026-12-28T16:00:20+01:00"), expires: Date.parse("2026-12-30T00:00:00+01:00"),
      description: expect.stringContaining("Des phénomènes habituels"), instruction: expect.stringContaining("Soyez attentifs"),
    });
  });

  it("un avis levé titré « Vigilance jaune » n'est pas une vigilance, même avant son expiration", () => {
    expect(LIFTED).toContain("<headline>Vigilance jaune avalanches</headline>");
    expect(parseCap(LIFTED, NOW)).toBeNull();
    expect(parseCap(LIFTED, Date.parse("2026-12-22T17:00:00+01:00"))).toBeNull();
  });

  it("écarte un avis expiré, vert, levé ou annulé, chacun pour sa raison", () => {
    expect(parseCap(YELLOW, Date.parse("2026-12-30T01:00:00+01:00"))).toBeNull();
    for (const changed of [
      YELLOW.replaceAll("2; yellow; Moderate", "1; green; Minor"),
      YELLOW.replaceAll("<responseType>Monitor</responseType>", "<responseType>AllClear</responseType>"),
      YELLOW.replace("<msgType>Alert</msgType>", "<msgType>Cancel</msgType>"),
    ]) expect(parseCap(changed, NOW)).toBeNull();
  });

  it("illisible n'est pas « aucune vigilance »", () => {
    expect(parseCap("<alert></alert>", NOW)).toBeUndefined();
    expect(parseCap("panne", NOW)).toBeUndefined();
    expect(parseCap(YELLOW.replaceAll("awareness_level", "autre"), NOW)).toBeUndefined();
  });
});

describe("le jour de la sortie", () => {
  const warning = parseCap(YELLOW, NOW) as Warning;

  it("ne garde que les avis qui touchent ce jour, les plus forts d'abord", () => {
    expect(warningsFor([warning], NOW, "2026-12-29")).toHaveLength(1);
    expect(warningsFor([warning], NOW, "2026-12-28")).toEqual([]);
    expect(warningsFor([warning], NOW, "2026-12-30")).toEqual([]);
    expect(warningsFor([warning, { ...warning, id: "autre", level: 3 }], NOW, "").map(({ level }) => level)).toEqual([3, 2]);
  });

  it("seuls l'orange et le rouge font monter le bloc", () => {
    expect(hasStrong([warning], NOW, "")).toBe(false);
    expect(hasStrong([{ ...warning, level: 3 }], NOW, "2026-12-29")).toBe(true);
    expect(hasStrong([{ ...warning, level: 4 }], NOW, "2026-12-30")).toBe(false);
  });

  it("ne va pas au-delà du lendemain", () => {
    expect(reaches("2026-12-29", NOW)).toBe(true);
    expect(reaches("2026-12-30", NOW)).toBe(false);
  });
});

describe("le département d'un point", () => {
  const codes = (lat: number, lng: number) => departmentsAt([{ lat, lng }], departments).map(({ code }) => code);

  it("se lit sur l'appareil, avec les voisins à moins de 2 km d'une limite", () => {
    expect(codes(45.92, 6.87)).toEqual(["74"]);
    expect(codes(42.1, 9.0)).toEqual(["2A"]);
    expect(codes(46.2, 7.6)).toEqual([]);
    // Au col du Galibier, à la limite de la Savoie et des Hautes-Alpes.
    expect(codes(45.064, 6.408)).toEqual(["05", "73"]);
  });

  it("réduit une longue trace en gardant ses deux bouts", () => {
    const points = Array.from({ length: 1000 }, (_, index) => index);
    const kept = sampled(points);
    expect([kept.length, kept[0], kept.at(-1)]).toEqual([40, 0, 999]);
  });

  it("chaque département du flux enregistré a un contour sous le même nom", () => {
    const names = new Set(departments.map(({ name }) => areaKey(name)));
    for (const area of ["Hautes Alpes", "Alpes-de-Haute-Provence", "Corse-du-Sud", "Pyrénées-Orientales", "Vaucluse"]) expect(names.has(areaKey(area))).toBe(true);
    expect(departments).toHaveLength(96);
  });
});

describe("le relais", () => {
  const url = "https://feeds.meteoalarm.org";
  const service = (cap: string | number = YELLOW) => vi.fn(async (address: string) => {
    if (address.includes("legacy-atom")) return new Response(ATOM);
    return typeof cap === "number" ? new Response("", { status: cap }) : new Response(cap);
  });

  it("ne demande l'avis qu'une fois, ne rend que les départements voulus et garde le flux moins de cinq minutes", async () => {
    let time = NOW;
    const fetcher = service();
    const read = createWarningsRelay({ url, fetcher, now: () => time });
    const answer = await read(["84"]);
    expect(answer).toMatchObject({ status: "ok", readAt: NOW, warnings: [{ level: 2, areas: ["Vaucluse"] }] });
    expect(fetcher.mock.calls.map(([address]) => address.replace(url, "").split("/")[1])).toEqual(["feeds", "api"]);
    time = NOW + 60_000;
    await read(["13"]);
    expect(fetcher).toHaveBeenCalledTimes(2);
    time = NOW + 4 * 60_000;
    await read(["84"]);
    expect(fetcher).toHaveBeenCalledTimes(3);
  });

  it("un département sans avis : liste vide, aucun avis demandé", async () => {
    const fetcher = service();
    expect(await createWarningsRelay({ url, fetcher, now: () => NOW })(["73"])).toMatchObject({ status: "ok", warnings: [] });
    expect(fetcher).toHaveBeenCalledTimes(1);
  });

  it("panne, avis illisible, adresse hors du service ou source coupée : jamais une liste vide", async () => {
    vi.spyOn(console, "warn").mockImplementation(() => {});
    expect(await createWarningsRelay({ url, fetcher: service(503), now: () => NOW })(["84"])).toEqual({ status: "failed" });
    expect(await createWarningsRelay({ url, fetcher: service("vide"), now: () => NOW })(["84"])).toEqual({ status: "failed" });
    expect(await createWarningsRelay({ url, fetcher: async () => new Response("", { status: 500 }), now: () => NOW })(["84"])).toEqual({ status: "failed" });
    const off = service();
    expect(await createWarningsRelay({ url: "off", fetcher: off })(["84"])).toEqual({ status: "failed" });
    expect(off).not.toHaveBeenCalled();
    const elsewhere = vi.fn(async () => new Response(ATOM.replaceAll(url, "https://ailleurs.exemple")));
    expect(await createWarningsRelay({ url, fetcher: elsewhere, now: () => NOW })(["84"])).toMatchObject({ status: "ok", warnings: [] });
    expect(elsewhere).toHaveBeenCalledTimes(1);
  });
});

describe("la demande du navigateur", () => {
  const load = async () => departments;
  const answer = { status: "ok", warnings: [], updatedAt: 1, readAt: 2 };

  it("n'envoie que les numéros de département", async () => {
    const fetcher = vi.fn(async () => new Response(JSON.stringify(answer)));
    expect(await askVigilances([{ lat: 45.92, lng: 6.87 }], fetcher, load)).toEqual({ ...answer, departments: ["Haute-Savoie"] });
    expect(fetcher).toHaveBeenCalledWith("/api/vigilance/fr?dep=74", expect.objectContaining({ cache: "no-store" }));
  });

  it("hors de France rien ne part ; un refus n'est pas une liste vide", async () => {
    const fetcher = vi.fn(async () => new Response(JSON.stringify({ status: "failed" }), { status: 502 }));
    expect(await askVigilances([{ lat: 46.2, lng: 7.6 }], fetcher, load)).toEqual({ status: "outside" });
    expect(fetcher).not.toHaveBeenCalled();
    expect(await askVigilances([{ lat: 45.92, lng: 6.87 }], fetcher, load)).toEqual({ status: "failed" });
  });
});
