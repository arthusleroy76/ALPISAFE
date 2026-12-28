import { describe, expect, it } from "vitest";
import { parkingsRubric, roadsRubric, zonesRubric } from "@/features/preparation-sorties/logique/sortie/nearby";
import { buildSynthesis } from "@/features/preparation-sorties/logique/sortie/synthesis";
import type { Roads } from "@/features/routes-et-cols/donnees/roads";
import type { ZoneAnswer } from "@/features/zones-protegees/donnees/zones";

const at = Date.parse("2026-12-28T13:02:00Z");
const start = { lat: 45, lng: 6 };
const idle = { step: "idle" as const };
const found = { step: "found" as const, from: start, askedAt: at, list: {} as never };
const failed = { step: "failed" as const, from: start };
const busy = { step: "busy" as const, from: start };

describe("parkings et transports", () => {
  it("deux demandes distinctes, dites chacune", () => {
    expect(parkingsRubric(idle, idle, start)).toEqual({ state: "not-asked", summary: "pas demandé" });
    const half = parkingsRubric(found, idle, start);
    expect(half.state).toBe("partial");
    expect(half.summary).toMatch(/^Parkings : réponse le .+ à \d{2}:\d{2} · Transports : pas demandé$/);
    expect(parkingsRubric(found, found, start).state).toBe("answered");
    expect(parkingsRubric(failed, idle, start)).toEqual({ state: "failed", summary: "Parkings : échec · Transports : pas demandé" });
    expect(parkingsRubric(busy, busy, start)).toEqual({ state: "failed", summary: "Parkings : échec · Transports : échec" });
    expect(parkingsRubric(found, failed, start).state).toBe("partial");
    expect(parkingsRubric({ step: "asking", from: start }, idle, start).state).toBe("asking");
  });

  it("une réponse sur le départ d'une autre trace ne vaut pas", () => {
    expect(parkingsRubric(found, found, { lat: 46, lng: 7 }).state).toBe("not-asked");
  });
});

const ok = { status: "ok" as const };
const roads = (parts: Partial<Record<"bison" | "ign" | "bolzano", "ok" | "failed">>, publishedAt = at - 600_000) => ({
  step: "found" as const, from: start, askedAt: at,
  roads: Object.fromEntries(Object.entries(parts).map(([id, status]) => [id, { status, publishedAt, events: [], list: [], truncated: false }])) as unknown as Roads,
});

describe("routes et cols", () => {
  it("heure, réponse partielle, échec : jamais un nombre d'événements", () => {
    expect(roadsRubric(idle, start, at)).toEqual({ state: "not-asked", summary: "pas demandé" });
    const answered = roadsRubric(roads({ bison: ok.status, ign: ok.status }), start, at);
    expect(answered.state).toBe("answered");
    expect(answered.summary).toMatch(/^réponse le .+ à \d{2}:\d{2}$/);
    expect(roadsRubric(roads({ bison: "ok", ign: "failed" }), start, at).state).toBe("partial");
    expect(roadsRubric(roads({ bison: "failed", ign: "failed" }), start, at)).toEqual({ state: "failed", summary: "échec" });
  });

  it("un fichier de Bison Futé de plus de 6 h, non affiché, ne compte pas comme une réponse", () => {
    expect(roadsRubric(roads({ bison: "ok", ign: "ok" }, at - 7 * 3_600_000), start, at).state).toBe("partial");
  });

  it("secteur sans source routière : ni « pas demandé » ni réponse", () => {
    expect(roadsRubric(idle, { lat: 48.2, lng: 16.4 }, at)).toEqual({ state: "no-source", summary: "aucune source lue pour ce secteur" });
  });
});

describe("zones protégées", () => {
  const segments = [{ points: [] }];
  const zones = (...statuses: Array<"ok" | "failed" | "off" | "outside">) => ({
    step: "found" as const, segments, askedAt: at,
    answer: Object.fromEntries(statuses.map((status, index) => [index, { status, zones: [], hidden: false }])) as unknown as ZoneAnswer,
  });

  it("suit les couches lues, et ne vaut que pour le tracé demandé", () => {
    expect(zonesRubric(idle, segments).state).toBe("not-asked");
    expect(zonesRubric(zones("ok", "outside", "off"), segments).state).toBe("answered");
    expect(zonesRubric(zones("ok", "failed"), segments).state).toBe("partial");
    expect(zonesRubric(zones("failed", "outside"), segments).state).toBe("failed");
    expect(zonesRubric(zones("outside", "off"), segments)).toEqual({ state: "no-source", summary: "aucune couche lue pour ce tracé" });
    expect(zonesRubric(zones("ok"), [{ points: [] }]).state).toBe("not-asked");
  });
});

describe("ce qu'AlpiSafe ne sait pas sur l'accès", () => {
  const unknown = buildSynthesis({
    gpx: { name: null, segments: [], waypoints: [] } as never, now: at, available: { weather: false, webcams: false }, weather: null,
    avalanche: { entries: [], withoutBulletin: [], unreachable: [], frenchMassifMissing: false }, aspects: { status: "unknown" },
    huts: [], webcams: { step: "not-loaded" }, toVerify: [],
  }).unknown.join(" ");

  it("reprend les limites des trois blocs, sans dire que parkings et fermetures sont inconnus en bloc", () => {
    for (const words of [/départementales/, /sites d’escalade/, /arrêté communal ou préfectoral/, /horaires/, /places libres/]) expect(unknown).toMatch(words);
    expect(unknown).not.toContain("L’accès et les routes : fermetures, parkings, navettes.");
  });
});
