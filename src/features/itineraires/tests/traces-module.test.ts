import { describe, expect, it, vi } from "vitest";
import { createRoutes } from "@/features/itineraires/donnees/routes";

vi.mock("@/features/itineraires/donnees/traces", () => {
  throw new Error("morceau absent");
});

describe("module des traces non chargé", () => {
  it("rien n'est envoyé, et aucune source n'est dite muette", async () => {
    const fetcher = vi.fn(() => Promise.resolve(Response.json({ status: "ok", routes: [] })));
    const on = (url: string) => ({ enabled: true, url });
    const client = createRoutes({ provider: { c2c: on("https://c"), osm: on("https://o"), ch: on("https://g") }, fetcher });
    expect(await client.list({ lat: 46.5, lng: 7 }, "")).toMatchObject({ unloaded: true, missing: [], busy: [], asked: [] });
    expect(fetcher).not.toHaveBeenCalled();
    // L'alpinisme ne demande que camptocamp : il n'a pas besoin du module.
    expect((await client.list({ lat: 46.5, lng: 7 }, "alpinisme")).asked).toEqual(["c2c"]);
  });
});
