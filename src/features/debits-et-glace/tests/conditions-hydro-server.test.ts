import { readFileSync } from "node:fs";
import { describe, expect, it, vi } from "vitest";
import { answerHydro, createHydroRelay } from "@/features/debits-et-glace/donnees/hydro-server";

const read = (name: string) => readFileSync(`tests/fixtures/network/${name}`, "utf8");
const stations = read("hubeau-stations-enregistre-2026-12-22.json");
const heightVaneon = read("hubeau-obs-H-vaneon-enregistre-2026-12-22.json");
const flowGuisane = read("hubeau-obs-Q-guisane-enregistre-2026-12-22.json");
const empty = JSON.stringify({ count: 0, data: [] });
const BASE = "https://hubeau.exemple.test/api/v2/hydrometrie";
const NOW = Date.parse("2026-12-22T15:20:00Z");

function service(options: { failStations?: boolean; failObs?: boolean; emptyStations?: boolean } = {}) {
  return vi.fn(async (url: string) => {
    const u = new URL(url);
    if (u.pathname.endsWith("/referentiel/stations")) {
      return new Response(options.emptyStations ? empty : stations, { status: options.failStations ? 503 : 200 });
    }
    if (u.pathname.endsWith("/observations_tr")) {
      if (options.failObs) return new Response("{}", { status: 503 });
      const grandeur = u.searchParams.get("grandeur_hydro");
      return new Response(grandeur === "Q" && u.searchParams.get("code_entite") === "X001501002" ? flowGuisane : grandeur === "H" ? heightVaneon : empty);
    }
    return new Response("{}", { status: 404 });
  });
}

describe("relais des stations hydrométriques de Hub'Eau", () => {
  it("rend les stations proches avec leur dernière hauteur et leur dernier débit, distance calculée par AlpiSafe", async () => {
    const fetcher = service();
    const relay = createHydroRelay({ base: BASE, fetcher, now: () => NOW });
    const answer = await relay.read({ lat: 45.05, lng: 6.4 });
    expect(answer.status).toBe("ok");
    if (answer.status !== "ok") return;
    expect(answer.stations).toHaveLength(1);
    const [guisane] = answer.stations;
    expect(guisane).toMatchObject({ code: "X001501002", river: "La Guisane" });
    expect(guisane.distanceKm).toBeGreaterThan(9);
    expect(guisane.flow).toEqual({ value: 1170, measuredAt: Date.parse("2026-12-22T15:00:00Z") / 1000, method: "Calculée" });
    expect(answer.receivedAt).toBe(NOW);
    expect(answer.radiusKm).toBe(15);
  });

  it("n'envoie à Hub'Eau que le point arrondi à 0,01°", async () => {
    const fetcher = service();
    const relay = createHydroRelay({ base: BASE, fetcher, now: () => NOW });
    await relay.read({ lat: 45.0549, lng: 6.4051 });
    const first = new URL(fetcher.mock.calls[0][0]);
    expect(first.searchParams.get("latitude")).toBe("45.05");
    expect(first.searchParams.get("longitude")).toBe("6.41");
  });

  it("garde la réponse cinq minutes par point arrondi", async () => {
    let time = NOW;
    const fetcher = service();
    const relay = createHydroRelay({ base: BASE, fetcher, now: () => time });
    await relay.read({ lat: 45.05, lng: 6.4 });
    const calls = fetcher.mock.calls.length;
    time += 4 * 60_000;
    await relay.read({ lat: 45.0501, lng: 6.4002 });
    expect(fetcher).toHaveBeenCalledTimes(calls);
    time += 2 * 60_000;
    await relay.read({ lat: 45.05, lng: 6.4 });
    expect(fetcher.mock.calls.length).toBeGreaterThan(calls);
  });

  it("dit « aucune station » quand rien n'est dans le rayon, sans rien inventer", async () => {
    const relay = createHydroRelay({ base: BASE, fetcher: service({ emptyStations: true }), now: () => NOW });
    expect(await relay.read({ lat: 45.05, lng: 6.4 })).toEqual({ status: "none", radiusKm: 15 });
  });

  it("hors de la France, ne demande rien", async () => {
    const fetcher = service();
    const relay = createHydroRelay({ base: BASE, fetcher, now: () => NOW });
    expect(await relay.read({ lat: 46.0, lng: 11.5 })).toEqual({ status: "out" });
    expect(fetcher).not.toHaveBeenCalled();
  });

  it("échec de la liste : « failed », retenu une minute seulement", async () => {
    let time = NOW;
    const fetcher = service({ failStations: true });
    const relay = createHydroRelay({ base: BASE, fetcher, now: () => time });
    expect(await relay.read({ lat: 45.05, lng: 6.4 })).toEqual({ status: "failed" });
    await relay.read({ lat: 45.05, lng: 6.4 });
    expect(fetcher).toHaveBeenCalledTimes(1);
    time += 61_000;
    await relay.read({ lat: 45.05, lng: 6.4 });
    expect(fetcher).toHaveBeenCalledTimes(2);
  });

  it("une station sans mesure reste dans la liste avec « aucune mesure », les autres ne tombent pas", async () => {
    const relay = createHydroRelay({ base: BASE, fetcher: service({ failObs: true }), now: () => NOW });
    const answer = await relay.read({ lat: 45.05, lng: 6.4 });
    expect(answer.status).toBe("ok");
    if (answer.status === "ok") expect(answer.stations[0]).toMatchObject({ code: "X001501002", height: null, flow: null });
  });

  it("coupé : rien n'est demandé", async () => {
    const fetcher = service();
    const relay = createHydroRelay({ base: "off", fetcher, now: () => NOW });
    expect(await relay.read({ lat: 45.05, lng: 6.4 })).toEqual({ status: "failed" });
    expect(fetcher).not.toHaveBeenCalled();
  });
});

describe("réponse du relais à une demande du navigateur", () => {
  const relay = createHydroRelay({ base: BASE, fetcher: service(), now: () => NOW });
  it("400 quand les coordonnées sont mal formées ou hors du globe", async () => {
    for (const [lat, lng] of [[null, "6"], ["45", null], ["abc", "6"], ["95", "6"], ["45", "200"]] as const) {
      expect((await answerHydro(lat, lng, relay, true)).status).toBe(400);
    }
  });
  it("404 quand la source est coupée", async () => {
    expect((await answerHydro("45.05", "6.4", relay, false)).status).toBe(404);
  });
  it("200 avec la liste, jamais mise en cache par le navigateur", async () => {
    const result = await answerHydro("45.05", "6.4", relay, true);
    expect(result.status).toBe(200);
    expect(result.headers["cache-control"]).toBe("no-store");
  });
});
