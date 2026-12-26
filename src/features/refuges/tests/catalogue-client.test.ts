import { describe, expect, it, vi } from "vitest";
import { createCatalogue } from "@/features/refuges/donnees/catalogue";
import { packPoints } from "@/features/refuges/logique/catalogue/points";
import { corridorArea } from "@/features/refuges/logique/catalogue/corridor";
import { structure } from "./fixtures-catalogue";

const hut = structure({ id: "un", lat: 45.5, lng: 6.5 });
const FILES: Record<string, unknown> = {
  "/data/refuges/index.json": { dataDate: "2026-12-23", cells: { N45E006: 1, N45E007: 0 }, unread: [] },
  "/data/refuges/points.json": packPoints([hut]),
  "/data/refuges/N45E006.json": { cell: "N45E006", structures: [hut] },
};

function setup() {
  const down = new Set<string>();
  const asked: string[] = [];
  const fetcher = vi.fn(async (url: string | URL | Request) => {
    const path = String(url);
    asked.push(path);
    if (down.has(path)) throw new TypeError("réseau coupé");
    return path in FILES ? Response.json(FILES[path]) : new Response("<html>", { status: 404 });
  });
  return { down, asked, catalogue: createCatalogue(fetcher as typeof fetch) };
}

const track = (lon: number, lat = 45.5) => corridorArea([[{ lat, lon }, { lat, lon: lon + 0.01 }]], 1000)!;

describe("catalogue dans le navigateur", () => {
  it("points : rendus avec la date des données, demandés une fois", async () => {
    const { catalogue, asked } = setup();
    const first = await catalogue.points();
    await catalogue.points();
    expect(first).toMatchObject({ status: "ok", dataDate: "2026-12-23", cells: { N45E006: 1, N45E007: 0 }, points: [{ id: "un" }] });
    expect([...asked].sort()).toEqual(["/data/refuges/index.json", "/data/refuges/points.json"]);
  });

  it("anciennes adresses : absentes = vide, valeur mal formée ignorée", async () => {
    expect(await setup().catalogue.points()).toMatchObject({ moved: {} });
    for (const [moved, read] of [[{ a: "un", b: 3, c: "" }, { a: "un" }], ["un", {}], [["un"], {}]]) {
      const before = FILES["/data/refuges/index.json"];
      FILES["/data/refuges/index.json"] = { ...(before as object), moved };
      expect(await setup().catalogue.points()).toMatchObject({ status: "ok", moved: read });
      FILES["/data/refuges/index.json"] = before;
    }
  });

  it("un échec n'est pas gardé en mémoire", async () => {
    const { catalogue, down } = setup();
    down.add("/data/refuges/points.json");
    expect(await catalogue.points()).toEqual({ status: "failed" });
    down.clear();
    expect((await catalogue.points()).status).toBe("ok");
  });

  it("fiche : trouvée, absente, ou échec", async () => {
    const { catalogue } = setup();
    expect(await catalogue.structure("un", hut)).toEqual({ status: "ok", structure: hut });
    expect(await catalogue.structure("deux", hut)).toEqual({ status: "missing" });
    expect(await catalogue.structure("un", { lat: 10, lng: 10 })).toEqual({ status: "missing" });
    const other = setup();
    other.down.add("/data/refuges/N45E006.json");
    expect(await other.catalogue.structure("un", hut)).toEqual({ status: "failed" });
  });

  it("zone : une case est demandée une fois ; une case vide n'est pas demandée", async () => {
    const { catalogue, asked } = setup();
    expect(await catalogue.area(track(6.5))).toEqual({ status: "ok", structures: [hut], dataDate: "2026-12-23", partial: false });
    await catalogue.area(track(6.5));
    expect(await catalogue.area(track(7.5))).toEqual({ status: "ok", structures: [], dataDate: "2026-12-23", partial: false });
    expect(asked.filter((path) => path.includes("N4"))).toEqual(["/data/refuges/N45E006.json"]);
  });

  it("zone hors du catalogue, ou à moitié dehors", async () => {
    const { catalogue } = setup();
    expect(await catalogue.area(track(20))).toEqual({ status: "outside" });
    expect(await catalogue.area(track(5.995))).toMatchObject({ status: "ok", partial: true, structures: [hut] });
  });

  it.each(["/data/refuges/index.json", "/data/refuges/N45E006.json"])("%s en échec : jamais une zone vide, puis nouvel essai", async (path) => {
    const { catalogue, down } = setup();
    down.add(path);
    expect(await catalogue.area(track(6.5))).toEqual({ status: "failed" });
    down.clear();
    expect((await catalogue.area(track(6.5))).status).toBe("ok");
  });
});
