import { describe, expect, it, vi } from "vitest";
import { fetchHydro, fetchVigilance } from "@/features/debits-et-glace/donnees/hydro";
import { fetchIce } from "@/features/debits-et-glace/donnees/ice";

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status });
const POINT = { lat: 45.0549, lng: 6.4051 };

describe("demande des stations au relais d'AlpiSafe", () => {
  it("n'envoie que le point arrondi à 0,01°, à AlpiSafe", async () => {
    const fetcher = vi.fn(async () => json({ status: "none", radiusKm: 15 }));
    expect(await fetchHydro("fr", POINT, { fetcher })).toEqual({ status: "none", radiusKm: 15 });
    expect(fetcher).toHaveBeenCalledWith("/api/hydro/fr?lat=45.05&lng=6.41", expect.objectContaining({ credentials: "same-origin" }));
  });
  it("rend la réponse « hors de France » telle quelle", async () => {
    expect(await fetchHydro("fr", POINT, { fetcher: async () => json({ status: "out" }) })).toEqual({ status: "out" });
  });
  it("demande chaque pays à son relais", async () => {
    const fetcher = vi.fn(async () => json({ status: "none", radiusKm: 15 }));
    await fetchHydro("it-bz", POINT, { fetcher });
    expect(fetcher).toHaveBeenCalledWith("/api/hydro/it-bz?lat=45.05&lng=6.41", expect.anything());
  });
  it("la vigilance crues a son relais ; une réponse mal formée donne « failed »", async () => {
    const fetcher = vi.fn(async () => json({ status: "none", publishedAt: 1, radiusKm: 15, receivedAt: 2 }));
    expect(await fetchVigilance(POINT, { fetcher })).toMatchObject({ status: "none" });
    expect(fetcher).toHaveBeenCalledWith("/api/hydro/fr/vigilance?lat=45.05&lng=6.41", expect.anything());
    expect(await fetchVigilance(POINT, { fetcher: async () => json({ status: "ok", sections: 3 }) })).toEqual({ status: "failed" });
    expect(await fetchVigilance(POINT, { fetcher: async () => json({ status: "none", radiusKm: 15 }) })).toEqual({ status: "failed" });
  });
  it("une réponse d'erreur, mal formée ou une panne réseau donnent « failed », sans rien inventer", async () => {
    expect(await fetchHydro("fr", POINT, { fetcher: async () => json({ status: "failed" }, 502) })).toEqual({ status: "failed" });
    expect(await fetchHydro("fr", POINT, { fetcher: async () => json({ status: "ok", stations: "x" }) })).toEqual({ status: "failed" });
    expect(await fetchHydro("fr", POINT, { fetcher: async () => { throw new Error("réseau"); } })).toEqual({ status: "failed" });
  });
});

describe("demande du repère de gel à Open-Meteo", () => {
  const provider = { enabled: true, url: "https://meteo.exemple.test" };
  const body = { elevation: 2200, hourly_units: { temperature_2m: "°C" }, hourly: { time: [0, 3600], temperature_2m: [-1, null] } };
  it("rend la série et l'heure de la demande", async () => {
    const fetcher = vi.fn<(url: string) => Promise<Response>>(async () => json(body));
    const answer = await fetchIce(POINT, 2200, { provider, fetcher, now: () => 5000 });
    expect(answer).toMatchObject({ status: "ok", askedAt: 5000, series: { elevation: 2200 } });
    expect(fetcher.mock.calls[0][0]).toContain("elevation=2200");
  });
  it("429 : occupé ; autre erreur ou service coupé : échec", async () => {
    expect(await fetchIce(POINT, null, { provider, fetcher: async () => json({}, 429) })).toEqual({ status: "busy" });
    expect(await fetchIce(POINT, null, { provider, fetcher: async () => json({}, 500) })).toEqual({ status: "failed" });
    expect(await fetchIce(POINT, null, { provider: { enabled: false, url: "" }, fetcher: async () => json(body) })).toEqual({ status: "failed" });
    expect(await fetchIce(POINT, null, { provider, fetcher: async () => json({ nothing: 1 }) })).toEqual({ status: "failed" });
  });
});
