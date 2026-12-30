import { afterEach, describe, expect, it, vi } from "vitest";
import type { SavedOuting } from "@/features/preparation-sorties/logique/sortie/saved";

/** Données fictives — ne pas utiliser pour une sortie. */
const outing = (lat: number, lon: number) => ({
  id: "a", title: "Sortie fictive", details: { date: "" },
  main: { text: `<?xml version="1.0"?><gpx version="1.1" creator="tests"><trk><trkseg><trkpt lat="${lat}" lon="${lon}"/><trkpt lat="${lat + 0.001}" lon="${lon}"/></trkseg></trk></gpx>` },
}) as unknown as SavedOuting;

const bulletin = (lat: number, lon: number) => ({
  id: "fictif", publishedAt: 100, validFrom: 0, validTo: 1000, nextUpdate: null, regions: ["Zone fictive"], problems: [],
  ratings: [{ level: 2, word: "limité", subdivision: "", period: "all_day" }],
  rings: [[[[lon - 1, lat - 1], [lon + 1, lat - 1], [lon + 1, lat + 1], [lon - 1, lat + 1], [lon - 1, lat - 1]]]],
});

const LOMBARDY = [46.3, 10.3] as const;
const ARAN = [42.7, 0.8] as const;
const LOMBARDY_SOURCE = "AINEVA (ARPA Lombardia, CC BY 4.0)";
const ARAN_SOURCE = "Val d’Aran (Lauegi, Conselh Generau d’Aran, CC BY 4.0)";

const placed = (lat: number, lng: number) => ({ id: "a", title: "Sortie fictive", details: { date: "" }, prep: { place: { lat, lng } } }) as unknown as SavedOuting;

async function observe([lat, lon]: readonly [number, number], down = "", build = outing) {
  const asked: string[] = [];
  vi.stubGlobal("fetch", async (url: string) => {
    asked.push(url);
    return url === down
      ? new Response(JSON.stringify({ status: "failed" }), { status: 502 })
      : new Response(JSON.stringify({ status: "ok", receivedAt: 1, bulletins: [bulletin(lat, lon)] }));
  });
  const { observeOuting } = await import("@/features/alertes/donnees/follow-observe");
  return { observation: await observeOuting(build(lat, lon)), asked };
}

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
  vi.resetModules();
});

describe("observeOuting, Italie et Val d’Aran", () => {
  it("suit le bulletin AINEVA de la région du départ, et ne demande que son numéro", async () => {
    const { observation, asked } = await observe(LOMBARDY);
    expect(asked).toContain("/api/avalanche/it?region=IT-25");
    expect(asked.filter((url) => url.startsWith("/api/avalanche/it") || url === "/api/avalanche/aran")).toHaveLength(1);
    expect(observation.bulletins[LOMBARDY_SOURCE]).toBe(100);
    expect(observation.digests?.[LOMBARDY_SOURCE]?.publishedAt).toBe(100);
  });

  it("suit le bulletin du Val d’Aran pour un départ dans le Val d’Aran", async () => {
    const { observation, asked } = await observe(ARAN);
    expect(asked).toContain("/api/avalanche/aran");
    expect(observation.bulletins[ARAN_SOURCE]).toBe(100);
  });

  it("suit la même source au lieu choisi quand la sortie n’a pas de trace", async () => {
    const { observation } = await observe(LOMBARDY, "", placed);
    expect(observation.bulletins[LOMBARDY_SOURCE]).toBe(100);
  });

  it("une panne laisse la source inconnue, pas « sans bulletin »", async () => {
    const { observation } = await observe(LOMBARDY, "/api/avalanche/it?region=IT-25");
    expect(Object.keys(observation.digests ?? {})).not.toContain(LOMBARDY_SOURCE);
  });

  it("ne demande rien à une source coupée", async () => {
    vi.stubEnv("NEXT_PUBLIC_AINEVA_BULLETIN_URL", "off");
    const { asked } = await observe(LOMBARDY);
    expect(asked.filter((url) => url.startsWith("/api/avalanche/it"))).toEqual([]);
  });
});
