import { describe, expect, it, vi } from "vitest";
import { createRoutes } from "@/features/itineraires/donnees/routes";

vi.mock("@/features/itineraires/donnees/traces", () => {
  throw new Error("morceau absent");
});

describe("module des traces non chargé", () => {
  it("range la source dans les manquantes et garde les autres réponses", async () => {
    const fetcher = (url: string) => Promise.resolve(Response.json(url.startsWith("/api/itineraires") ? { status: "ok", routes: [] } : { status: "ok", data: { elements: [] } }));
    const on = (url: string) => ({ enabled: true, url });
    const found = await createRoutes({ provider: { c2c: on("https://c"), osm: on("https://o"), ch: on("https://g") }, fetcher }).list({ lat: 46.5, lng: 7 }, "");
    expect(found.missing).toContain("ch");
    expect(found.asked).toContain("c2c");
  });
});
