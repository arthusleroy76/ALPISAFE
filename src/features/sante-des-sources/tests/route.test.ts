import { afterAll, describe, expect, it, vi } from "vitest";
import { RELAYED_SOURCES, type HealthReport } from "@/features/sante-des-sources/logique/sources";

vi.mock("next/server", () => ({ connection: () => Promise.resolve() }));

/** Un fragment de l’adresse demandée par source testée. */
const EXPECTED = [
  "aws.slf.ch/api/bulletin", "/api/imis/stations", "wiski.tirol.gv.at", "tawes-v1-10min/metadata", "/meteo/v1/stations", "pie_anag",
  "codice=T0103", "nivo_2026.csv.gz", "EUREGIO_fr", "incidents?region=AT-07", "IT-21_fr", "ES-CT-L", "id-massif=3&",
];

/** Recharge la route avec ces clés, aucun service ne répondant. */
async function call(windy: string, meteofrance: string) {
  const asked: string[] = [];
  vi.stubEnv("WINDY_WEBCAMS_API_KEY", windy);
  vi.stubEnv("METEOFRANCE_API_KEY", meteofrance);
  vi.stubGlobal("fetch", (url: string) => { asked.push(url); return Promise.reject(new Error(`injoignable ${url}`)); });
  vi.resetModules();
  const { GET } = await import("@/app/api/sources/etat/route");
  const response = await GET();
  const text = await response.text();
  const report = JSON.parse(text) as HealthReport;
  const states = Object.fromEntries(report.sources.map((source) => [source.id, source.state]));
  return { asked, response, text, report, states };
}

describe("route /api/sources/etat", () => {
  vi.useFakeTimers({ toFake: ["Date"], now: Date.parse("2026-12-27T12:00Z") });
  vi.spyOn(console, "warn").mockImplementation(() => {});
  afterAll(() => { vi.useRealTimers(); vi.unstubAllGlobals(); vi.unstubAllEnvs(); vi.restoreAllMocks(); });

  it("demande à chaque service testé sa propre lecture, et rien à Windy", async () => {
    const { asked, states } = await call("valeur-factice-windy", "valeur-factice-meteofrance");
    expect(asked.map((url) => EXPECTED.find((part) => url.includes(part)) ?? url).sort()).toEqual([...EXPECTED].sort());
    for (const { id } of RELAYED_SOURCES) expect(states[id]).toBe(id === "webcams" ? "untested" : "failed");
  });

  it("répond 200 même quand aucune source ne répond, avec les seuls champs prévus", async () => {
    const { response, report, text } = await call("valeur-factice-windy", "valeur-factice-meteofrance");
    expect(response.status).toBe(200);
    expect(response.headers.get("cache-control")).toBe("no-store");
    expect(response.headers.get("x-robots-tag")).toBe("noindex");
    expect(Object.keys(report).sort()).toEqual(["checkedAt", "sources"]);
    expect(report.sources.map((source) => source.id)).toEqual(RELAYED_SOURCES.map((source) => source.id));
    for (const source of report.sources) expect(Object.keys(source).sort()).toEqual(["id", "state"]);
    expect(text).not.toMatch(/http|_KEY|valeur-factice|injoignable|apikey/i);
  });

  it("sans les deux clés, dit éteints le bulletin de Météo-France et les webcams", async () => {
    const { asked, states } = await call("", "");
    expect(states["meteofrance-bulletin"]).toBe("off");
    expect(states.webcams).toBe("off");
    expect(asked.filter((url) => url.includes("id-massif"))).toEqual([]);
  });

  it("dit éteinte une source coupée dans le registre, sans rien lui demander", async () => {
    vi.stubEnv("NEXT_PUBLIC_TYROL_STATIONS_URL", "off");
    const { asked, states } = await call("", "");
    expect(states.tyrol).toBe("off");
    expect(states["slf-neige"]).toBe("failed");
    expect(asked.filter((url) => url.includes("wiski.tirol.gv.at"))).toEqual([]);
  });
});
