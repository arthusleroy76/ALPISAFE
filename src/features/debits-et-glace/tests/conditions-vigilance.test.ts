import { readFileSync } from "node:fs";
import { describe, expect, it, vi } from "vitest";
import { createVigilanceRelay } from "@/features/debits-et-glace/donnees/vigilance-server";
import { bulletinAge, coversDay, parseVigicrues, sectionsNear } from "@/features/debits-et-glace/logique/vigilance";

const fixture = readFileSync("tests/fixtures/network/vigicrues-infovigicru-reduit-2026-12-28.json", "utf8");
const at = (iso: string) => Date.parse(iso) / 1000;
const PUBLISHED = at("2026-12-27T15:57:20+01:00");
/** Un point sur l'Arc, près du premier sommet du tronçon enregistré. */
const POINT = { lat: 45.21, lng: 6.72 };

describe("lecture du flux de Vigicrues", () => {
  const bulletin = parseVigicrues(JSON.parse(fixture))!;

  it("lit la date du bulletin et les tronçons avec leur niveau", () => {
    expect(bulletin.publishedAt).toBe(PUBLISHED);
    expect(bulletin.sections.map((s) => s.name)).toEqual(["Tavignano aval", "Arc moyen", "Isère-Tarentaise"]);
    expect(bulletin.sections[0].level).toBe(1);
  });
  it("ne rend que les tronçons à 15 km au plus, avec leur distance au tracé", () => {
    const near = sectionsNear(POINT, bulletin.sections);
    expect(near.map((s) => s.name)).toEqual(["Arc moyen"]);
    expect(near[0].distanceKm).toBeLessThan(2);
    expect(near[0]).not.toHaveProperty("lines");
    expect(sectionsNear({ lat: 48.85, lng: 2.35 }, bulletin.sections)).toEqual([]);
  });
  it("mesure la distance au segment, pas seulement aux sommets", () => {
    const [near] = sectionsNear({ lat: 45.0, lng: 6.5 }, [{ code: "X", name: "X", level: 1, lines: [[[6, 45], [7, 45]]] }]);
    expect(near.distanceKm).toBeLessThan(0.1);
  });
  it("un niveau hors de 1 à 4 reste inconnu, jamais deviné", () => {
    const raw = JSON.parse(fixture) as { features: Array<{ properties: { NivInfViCr: unknown } }> };
    raw.features[0].properties.NivInfViCr = 7;
    expect(parseVigicrues(raw)!.sections[0].level).toBeNull();
  });
  it("sans date ou sans liste, la réponse est refusée", () => {
    expect(parseVigicrues({ features: [] })).toBeNull();
    expect(parseVigicrues({ DtHrInfoVigiCru: "2026-12-27T14:57:20+00:00" })).toBeNull();
  });
});

describe("fraîcheur du bulletin (publications à 10 h et 16 h, heure de Paris)", () => {
  it.each([
    ["juste après", "2026-12-27T16:30:00+01:00", "current"],
    ["10 h attendue, marge d'une heure pas passée", "2026-12-28T10:30:00+01:00", "current"],
    ["la publication de 10 h manque", "2026-12-28T11:01:00+01:00", "old"],
    ["plus de 24 h", "2026-12-28T16:00:00+01:00", "expired"],
  ])("%s", (_name, now, expected) => {
    expect(bulletinAge(PUBLISHED, at(now))).toBe(expected);
  });
  it("ne couvre que le jour de la publication et le lendemain", () => {
    expect(coversDay(PUBLISHED, undefined)).toBe(true);
    expect(coversDay(PUBLISHED, "")).toBe(true);
    expect(coversDay(PUBLISHED, "2026-12-28")).toBe(true);
    expect(coversDay(PUBLISHED, "2026-12-29")).toBe(false);
  });
});

describe("relais de Vigicrues", () => {
  const service = (status = 200) => vi.fn(async (url: string) => new Response(url ? fixture : "", { status }));

  it("lit le fichier national une fois, sans coordonnées, et ne renvoie que les tronçons proches", async () => {
    const fetcher = service();
    let time = PUBLISHED * 1000;
    const relay = createVigilanceRelay({ url: "https://vigicrues.exemple.test/InfoVigiCru.geojson", fetcher, now: () => time });
    const answer = await relay.read(POINT);
    expect(answer).toMatchObject({ status: "ok", publishedAt: PUBLISHED, radiusKm: 15, sections: [{ name: "Arc moyen", level: 1 }] });
    time += 14 * 60_000;
    expect((await relay.read({ lat: 48.85, lng: 2.35 })).status).toBe("none");
    expect(fetcher).toHaveBeenCalledTimes(1);
    expect(fetcher.mock.calls[0][0]).toBe("https://vigicrues.exemple.test/InfoVigiCru.geojson");
    time += 2 * 60_000;
    await relay.read(POINT);
    expect(fetcher).toHaveBeenCalledTimes(2);
  });
  it("échec : « failed » ; coupé ou hors de France : rien n'est demandé", async () => {
    expect(await createVigilanceRelay({ url: "https://v.exemple.test", fetcher: service(503) }).read(POINT)).toEqual({ status: "failed" });
    const fetcher = service();
    expect(await createVigilanceRelay({ url: "off", fetcher }).read(POINT)).toEqual({ status: "failed" });
    expect(await createVigilanceRelay({ url: "https://v.exemple.test", fetcher }).read({ lat: 46.5, lng: 11.35 })).toEqual({ status: "out" });
    expect(fetcher).not.toHaveBeenCalled();
  });
});
