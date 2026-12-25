import { describe, expect, it } from "vitest";
import { createSki } from "@/features/domaines-skiables/donnees/ski";

const provider = { enabled: true, url: "https://overpass.example/api/interpreter" };
const centre = { lat: 45.05, lng: 6.4 };
const reply = (status: number, body: unknown) => async () => new Response(JSON.stringify(body), { status });

describe("client des domaines skiables", () => {
  it("demande le rectangle autour du centre au relais du serveur, avec les cookies du site seulement", async () => {
    const seen: Array<{ url: string; init?: RequestInit }> = [];
    const ski = createSki({ provider, fetcher: async (url, init) => { seen.push({ url, init }); return Response.json({ status: "ok", data: { elements: [] } }); } });
    expect(await ski.find(centre)).toMatchObject({ status: "ok", answer: { areas: [], pistes: [] } });
    expect(seen).toHaveLength(1);
    expect(seen[0].url.startsWith("/api/osm?kind=ski&bbox=")).toBe(true);
    expect(seen[0].init?.credentials).toBe("same-origin");
  });

  it("occupé quand le relais le dit, y compris pour un Overpass hors délai", async () => {
    expect(await createSki({ provider, fetcher: reply(429, { status: "busy" }) }).find(centre)).toEqual({ status: "busy" });
  });

  it("injoignable ou illisible : un échec, jamais une zone sans domaine", async () => {
    expect(await createSki({ provider, fetcher: async () => { throw new Error("réseau"); } }).find(centre)).toEqual({ status: "failed" });
    expect(await createSki({ provider, fetcher: reply(200, { status: "ok", data: { rien: 1 } }) }).find(centre)).toEqual({ status: "failed" });
    expect(await createSki({ provider, fetcher: reply(502, { status: "failed" }) }).find(centre)).toEqual({ status: "failed" });
    expect(await createSki({ provider, fetcher: async () => new Response("<html>", { status: 502 }) }).find(centre)).toEqual({ status: "failed" });
  });
});
