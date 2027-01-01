import { afterEach, describe, expect, it, vi } from "vitest";
import { GET } from "@/app/api/itineraires/c2c/route";
import { c2cSource } from "@/features/itineraires/donnees/routes-server";
import { frRoutesRecherche } from "@/shared/i18n/fr-routes-recherche";

const ask = (query: string) => GET(new Request(`https://alpisafe.exemple.test/api/itineraires/c2c?${query}`));

describe("relais /api/itineraires/c2c", () => {
  afterEach(() => vi.restoreAllMocks());

  it("refuse un numéro, une zone, une activité ou un texte invalides, sans rien demander à camptocamp", async () => {
    const route = vi.spyOn(c2cSource, "route");
    const list = vi.spyOn(c2cSource, "list");
    const search = vi.spyOn(c2cSource, "search");
    for (const query of [
      "id=0", "id=12a", "id=-3", "id=12345678901", "bbox=6,45,7", "bbox=6,45,7,46", "bbox=6.4,45,6.5,45.1&activity=parapente", "",
      "q=ab", "q=col+fictif&activity=parapente",
    ]) {
      const response = await ask(query);
      expect(response.status, query).toBe(400);
      expect(await response.json()).toEqual({ status: "failed" });
      expect(response.headers.get("cache-control")).toBe("no-store");
    }
    expect(route).not.toHaveBeenCalled();
    expect(list).not.toHaveBeenCalled();
    expect(search).not.toHaveBeenCalled();
  });

  it("transmet l'état de camptocamp par le code HTTP : 200, 429 occupé, 502 en échec", async () => {
    vi.spyOn(c2cSource, "route").mockResolvedValueOnce({ status: "busy" }).mockResolvedValueOnce({ status: "failed" });
    vi.spyOn(c2cSource, "list").mockResolvedValueOnce({ status: "ok", routes: [] });
    expect((await ask("id=845733")).status).toBe(429);
    expect((await ask("id=845733")).status).toBe(502);
    const listed = await ask("bbox=6.4,45,6.5,45.1&activity=vtt");
    expect(listed.status).toBe(200);
    expect(await listed.json()).toEqual({ status: "ok", routes: [] });
    expect(c2cSource.list).toHaveBeenCalledWith([6.4, 45, 6.5, 45.1], "vtt");
  });

  it("recherche par nom : texte et activité validés, transmis tels quels à camptocamp", async () => {
    const search = vi.spyOn(c2cSource, "search").mockResolvedValueOnce({ status: "ok", routes: [] }).mockResolvedValueOnce({ status: "busy" });
    const found = await ask("q=col+fictif&activity=alpinisme");
    expect(found.status).toBe(200);
    expect(await found.json()).toEqual({ status: "ok", routes: [] });
    expect(search).toHaveBeenCalledWith("col fictif", "alpinisme");
    expect((await ask("q=col+fictif")).status).toBe(429);
    expect(search).toHaveBeenLastCalledWith("col fictif", "");
  });
});

describe("texte « Ce qui part » des itinéraires", () => {
  it("ne parle du serveur d'AlpiSafe que si camptocamp est demandé", () => {
    expect(frRoutesRecherche.sent("camptocamp et OpenStreetMap", true)).toContain("par le serveur d’AlpiSafe");
    expect(frRoutesRecherche.sent("OpenStreetMap", false)).not.toContain("serveur");
  });
});
