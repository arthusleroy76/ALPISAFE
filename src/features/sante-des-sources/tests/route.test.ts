import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { RELAYED_SOURCES, type HealthReport } from "@/features/sante-des-sources/logique/sources";

vi.mock("next/server", () => ({ connection: () => Promise.resolve() }));

describe("route /api/sources/etat", () => {
  const asked: string[] = [];
  let response: Response;
  let text = "";
  let report: HealthReport;

  beforeAll(async () => {
    vi.stubEnv("WINDY_WEBCAMS_API_KEY", "valeur-factice-windy");
    vi.stubEnv("METEOFRANCE_API_KEY", "valeur-factice-meteofrance");
    vi.stubGlobal("fetch", (url: string) => { asked.push(url); return Promise.reject(new Error(`injoignable ${url}`)); });
    vi.spyOn(console, "warn").mockImplementation(() => {});
    vi.resetModules();
    const { GET } = await import("@/app/api/sources/etat/route");
    response = await GET();
    text = await response.text();
    report = JSON.parse(text) as HealthReport;
  });
  afterAll(() => { vi.unstubAllGlobals(); vi.unstubAllEnvs(); vi.restoreAllMocks(); });

  it("répond 200 même quand aucune source ne répond, sans mise en cache ni indexation", () => {
    expect(response.status).toBe(200);
    expect(response.headers.get("cache-control")).toBe("no-store");
    expect(response.headers.get("x-robots-tag")).toBe("noindex");
  });

  it("donne un état par source relayée, et ne teste pas les webcams", () => {
    expect(report.sources.map((source) => source.id)).toEqual(RELAYED_SOURCES.map((source) => source.id));
    for (const source of report.sources) expect(source.state).toBe(source.id === "webcams" ? "untested" : "failed");
    expect(asked.filter((url) => url.includes("windy"))).toEqual([]);
  });

  it("ne contient que les champs prévus : ni adresse, ni clé, ni message du service", () => {
    expect(Object.keys(report).sort()).toEqual(["checkedAt", "sources"]);
    for (const source of report.sources) expect(Object.keys(source).sort()).toEqual(["id", "state"]);
    expect(text).not.toMatch(/http|_KEY|valeur-factice|injoignable|apikey/i);
  });
});
