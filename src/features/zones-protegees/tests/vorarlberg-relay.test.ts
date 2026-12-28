import { describe, expect, it, vi } from "vitest";
import { createVorarlbergRelay } from "@/features/zones-protegees/donnees/vorarlberg-server";

const zone = {
  type: "Feature", id: "wildruhezone.60", geometry: { type: "MultiPolygon", coordinates: [[[[10, 47], [10.1, 47], [10.1, 47.1], [10, 47]]]] },
  properties: { name: "Muttwald", befristet_: "01.11.", befristet1: "30.04.", bescheid_d: "12.02.2018", zahl: "X", area: 1443162.9 },
};
const base = "https://vogis.cnv.at/geoserver/ows";

describe("relais des zones de repos du Vorarlberg", () => {
  it("demande la couche entière, sans rien de la trace, et ne transmet que ce qui est affiché", async () => {
    const fetcher = vi.fn(async (input: string) => (void input, Response.json({ type: "FeatureCollection", features: [zone] })));
    const body = await createVorarlbergRelay({ base, fetcher }).read();
    const url = new URL(fetcher.mock.calls[0][0]);
    expect(url.searchParams.get("typeName")).toBe("vogis:wildruhezone");
    expect(url.searchParams.has("bbox")).toBe(false);
    expect(body?.features[0]).toMatchObject({ id: zone.id, geometry: zone.geometry });
    expect(body?.features[0].properties).toEqual({ name: "Muttwald", befristet_: "01.11.", befristet1: "30.04.", bescheid_d: "12.02.2018", zahl: "X" });
  });

  it("une panne, une réponse illisible ou vide ne rendent jamais une liste vide", async () => {
    for (const response of [new Response("", { status: 500 }), new Response("<html>"), Response.json({ features: [] }), Response.json({})]) {
      expect(await createVorarlbergRelay({ base, fetcher: async () => response }).read()).toBeNull();
    }
  });

  it("la couche est gardée un jour ; un échec n'est pas gardé", async () => {
    let time = 0;
    const fetcher = vi.fn(async () => Response.json({ features: [zone] }));
    const relay = createVorarlbergRelay({ base, fetcher, now: () => time });
    await relay.read();
    await relay.read();
    expect(fetcher).toHaveBeenCalledTimes(1);
    time = 24 * 3600_000 + 1;
    await relay.read();
    expect(fetcher).toHaveBeenCalledTimes(2);

    const failing = vi.fn(async () => new Response("", { status: 500 }));
    const broken = createVorarlbergRelay({ base, fetcher: failing });
    await broken.read();
    await broken.read();
    expect(failing).toHaveBeenCalledTimes(2);
  });
});
