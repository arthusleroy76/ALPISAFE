import { describe, expect, it } from "vitest";
import { createSki } from "@/lib/ski";

const provider = { enabled: true, url: "https://overpass.example/api/interpreter" };
const centre = { lat: 45.05, lng: 6.4 };
const reply = (status: number, body: unknown) => async () => new Response(JSON.stringify(body), { status });

describe("client des domaines skiables", () => {
  it("demande le rectangle autour du centre à Overpass, sans cookie, et lit la réponse", async () => {
    const seen: Array<{ url: string; init?: RequestInit }> = [];
    const ski = createSki({ provider, fetcher: async (url, init) => { seen.push({ url, init }); return new Response(JSON.stringify({ elements: [] })); } });
    expect(await ski.find(centre)).toMatchObject({ status: "ok", answer: { areas: [], pistes: [] } });
    expect(seen).toHaveLength(1);
    expect(seen[0].url.startsWith(provider.url)).toBe(true);
    expect(decodeURIComponent(seen[0].url)).toContain("winter_sports");
    expect(seen[0].init?.credentials).toBe("omit");
  });

  it("occupé quand Overpass le dit, par un code ou par une remarque de délai", async () => {
    expect(await createSki({ provider, fetcher: reply(429, {}) }).find(centre)).toEqual({ status: "busy" });
    expect(await createSki({ provider, fetcher: reply(200, { remark: "runtime error: Query timed out", elements: [] }) }).find(centre)).toEqual({ status: "busy" });
  });

  it("injoignable ou illisible : un échec, jamais une zone sans domaine", async () => {
    expect(await createSki({ provider, fetcher: async () => { throw new Error("réseau"); } }).find(centre)).toEqual({ status: "failed" });
    expect(await createSki({ provider, fetcher: reply(200, { rien: 1 }) }).find(centre)).toEqual({ status: "failed" });
    expect(await createSki({ provider, fetcher: reply(500, {}) }).find(centre)).toEqual({ status: "failed" });
  });
});
