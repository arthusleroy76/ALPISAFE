import { afterEach, describe, expect, it, vi } from "vitest";
import { fetchBulletin } from "../../src/features/meteo-avalanches/avalanches/donnees/avalanche";
import { fetchBra } from "../../src/features/meteo-avalanches/avalanches/donnees/bra";

/**
 * Les relais d'AlpiSafe sont sur le même site que la page. Derrière la protection d'accès
 * de Vercel, une demande sans les cookies du site est renvoyée vers la page de connexion :
 * on envoie donc les cookies du même site, et seulement ceux-là.
 */
describe("demandes aux relais d'AlpiSafe", () => {
  afterEach(() => vi.unstubAllGlobals());

  const stub = (body: unknown) => {
    const fetcher = vi.fn<(url: string, init?: RequestInit) => Promise<Response>>(async () => Response.json(body));
    vi.stubGlobal("fetch", fetcher);
    return fetcher;
  };

  it("le bulletin de Météo-France part avec les cookies du même site seulement", async () => {
    const fetcher = stub({ status: "none" });
    await fetchBra(3);
    expect(fetcher.mock.calls[0][0]).toBe("/api/avalanche/fr?massif=3");
    expect(fetcher.mock.calls[0][1]).toMatchObject({ credentials: "same-origin" });
  });

  it("le bulletin du SLF part avec les cookies du même site seulement", async () => {
    const fetcher = stub({ status: "failed" });
    await fetchBulletin();
    expect(fetcher.mock.calls[0][0]).toBe("/api/avalanche/ch");
    expect(fetcher.mock.calls[0][1]).toMatchObject({ credentials: "same-origin" });
  });
});
