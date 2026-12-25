import { describe, expect, it, vi } from "vitest";
import type { DraftPoint } from "@/features/preparation-sorties/logique/sortie/draw";
import { elevateFromRelief, elevateLines, type TileReader } from "@/features/carte/relief/terrain-sampler";

const terrain = { enabled: true, tiles: "https://relief.exemple.test/{z}/{x}/{y}.webp", maxzoom: 14, tileSize: 512, attribution: "" };
const draft: DraftPoint[] = [{ lat: 45, lon: 6, name: "" }, { lat: 45.009, lon: 6, name: "Col" }];
/** Une tuile entière à 1500 m (Terrarium : R 133, G 220). */
const flat = () => Uint8ClampedArray.from({ length: 512 * 512 * 4 }, (_, i) => [133, 220, 0, 255][i % 4]);

describe("altitudes lues dans le relief", () => {
  it("lit chaque tuile une seule fois et rend les altitudes du modèle", async () => {
    const fetchTile = vi.fn<TileReader>(async () => flat());
    const result = await elevateFromRelief(draft, terrain, fetchTile);
    expect(result.status).toBe("ok");
    if (result.status !== "ok") return;
    expect(result.elevated.points.every((p) => p.ele === 1500)).toBe(true);
    expect(result.elevated.missing).toBe(0);
    expect(fetchTile.mock.calls.length).toBeLessThanOrEqual(2);
    expect(fetchTile.mock.calls[0][0]).toMatch(/^https:\/\/relief\.exemple\.test\/12\/\d+\/\d+\.webp$/);
  });
  it("dit quand une tuile manque, sans compléter l'altitude", async () => {
    const result = await elevateFromRelief(draft, terrain, async () => null);
    expect(result.status).toBe("incomplete");
  });
  it("refuse un tracé qui couvre trop de tuiles, sans rien demander", async () => {
    const wide: DraftPoint[] = [{ lat: 44, lon: 5, name: "" }, { lat: 47, lon: 12, name: "" }];
    const fetchTile = vi.fn<TileReader>(async () => flat());
    expect((await elevateFromRelief(wide, terrain, fetchTile)).status).toBe("too-wide");
    expect(fetchTile).not.toHaveBeenCalled();
  });
  it("ne demande rien quand le relief est coupé", async () => {
    const fetchTile = vi.fn<TileReader>(async () => flat());
    expect((await elevateFromRelief(draft, { ...terrain, enabled: false }, fetchTile)).status).toBe("failed");
    expect(fetchTile).not.toHaveBeenCalled();
  });
});

describe("altitudes du relief sur des lignes existantes", () => {
  const lines = [
    [{ lat: 45, lon: 6 }, { lat: 45.001, lon: 6 }, { lat: 45.002, lon: 6 }],
    [{ lat: 45.003, lon: 6.001 }, { lat: 45.004, lon: 6.001 }],
  ];
  it("lit une altitude à chaque point d'origine, sans en ajouter", async () => {
    const result = await elevateLines(lines, terrain, async () => flat());
    expect(result.status).toBe("ok");
    if (result.status !== "ok") return;
    expect(result.elevations.map((l) => l.length)).toEqual([3, 2]);
    expect(result.elevations.flat().every((e) => e === 1500)).toBe(true);
  });
  it("laisse null les points d'une tuile illisible", async () => {
    const result = await elevateLines(lines, terrain, async () => null);
    expect(result.status).toBe("incomplete");
    if (result.status !== "incomplete") return;
    expect(result.elevations.flat().every((e) => e === null)).toBe(true);
  });
  it("une tuile manque sur deux : ses points restent null, les autres gardent leur altitude", async () => {
    // Au zoom 12, la limite entre les colonnes 2116 et 2117 passe vers 6,064° E.
    const across = [[{ lat: 45, lon: 6.0 }, { lat: 45, lon: 6.1 }]];
    const result = await elevateLines(across, terrain, async (url) => (url.includes("/12/2117/") ? null : flat()));
    expect(result.status).toBe("incomplete");
    if (result.status !== "incomplete") return;
    expect(result.elevations).toEqual([[1500, null]]);
  });
  it("refuse des lignes qui couvrent trop de tuiles, sans rien demander", async () => {
    const wide = [Array.from({ length: 40 }, (_, i) => ({ lat: 44 + i * 0.075, lon: 5 + i * 0.175 }))];
    const fetchTile = vi.fn<TileReader>(async () => flat());
    expect((await elevateLines(wide, terrain, fetchTile)).status).toBe("too-wide");
    expect(fetchTile).not.toHaveBeenCalled();
  });
  it("ne demande rien quand le relief est coupé", async () => {
    const fetchTile = vi.fn<TileReader>(async () => flat());
    expect((await elevateLines(lines, { ...terrain, enabled: false }, fetchTile)).status).toBe("failed");
    expect(fetchTile).not.toHaveBeenCalled();
  });
});
