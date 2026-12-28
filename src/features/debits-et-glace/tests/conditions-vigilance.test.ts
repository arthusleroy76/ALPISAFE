import { readFileSync } from "node:fs";
import { describe, expect, it, vi } from "vitest";
import { createVigilanceRelay } from "@/features/debits-et-glace/donnees/vigilance-server";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { VigilanceResult } from "@/features/debits-et-glace/composants/VigilanceResult";
import { bulletinAge, outingCoverage, parseVigicrues, sectionsNear } from "@/features/debits-et-glace/logique/vigilance";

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
  it("rend tous les tronçons du rayon, du plus proche au plus loin : le plus haut niveau n'est pas coupé", () => {
    const along = (name: string, lng: number, level: 1 | 3) => ({ code: name, name, level, lines: [[[lng, 44.9], [lng, 45.1]]] });
    const near = sectionsNear({ lat: 45, lng: 6 }, [along("d", 6.15, 3), along("b", 6.05, 1), along("a", 6.01, 1), along("c", 6.1, 1)]);
    expect(near.map((s) => [s.name, s.level])).toEqual([["a", 1], ["b", 1], ["c", 1], ["d", 3]]);
  });
  it("aucun tronçon lisible : une panne, pas une liste vide", () => {
    expect(parseVigicrues({ DtHrInfoVigiCru: "2026-12-27T14:57:20+00:00", features: [] })).toBeNull();
    const raw = JSON.parse(fixture) as { features: Array<{ properties: { LbEntCru?: string } }> };
    for (const feature of raw.features) delete feature.properties.LbEntCru;
    expect(parseVigicrues(raw)).toBeNull();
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
  const morning = at("2026-12-27T10:00:00+01:00");
  it.each([
    ["celle de 16 h manque le soir même", "2026-12-27T17:30:00+01:00"],
    ["celle de 16 h de la veille manque au matin", "2026-12-28T09:00:00+01:00"],
  ])("%s", (_name, now) => {
    expect(bulletinAge(morning, at(now))).toBe("old");
  });
});

describe("sortie couverte par le bulletin : le jour de la publication, ou départ dans les 24 h qui la suivent", () => {
  const morning = at("2026-12-27T10:00:00+01:00");
  it.each([
    ["sans sortie", undefined, "covered"],
    ["sans date", { date: "", start: "08:00" }, "covered"],
    ["le jour même, l'après-midi", { date: "2026-12-27", start: "14:00" }, "covered"],
    ["le lendemain avant la fin de validité", { date: "2026-12-28", start: "09:00" }, "covered"],
    ["le lendemain après la fin de validité", { date: "2026-12-28", start: "14:00" }, "outside"],
    ["le jour même, départ avant la publication", { date: "2026-12-27", start: "06:00" }, "covered"],
    ["la veille de la publication", { date: "2026-12-26", start: "08:00" }, "outside"],
    ["sans heure, le jour de la publication", { date: "2026-12-27", start: "" }, "covered"],
    ["sans heure, le jour où le bulletin finit", { date: "2026-12-28", start: "" }, "unknown"],
    ["sans heure, plus tard", { date: "2026-12-29", start: "" }, "outside"],
    ["dans six jours", { date: "2027-01-02", start: "08:00" }, "outside"],
  ])("%s", (_name, outing, expected) => {
    expect(outingCoverage(morning, outing)).toBe(expected);
  });
});

describe("affichage de la vigilance", () => {
  const answer = { status: "ok" as const, publishedAt: at("2026-12-27T10:00:00+01:00"), radiusKm: 15, receivedAt: 0, sections: [{ code: "A", name: "Arc fictif", level: 3 as const, distanceKm: 1 }] };
  const render = (outing?: { date: string; start: string; severalDays: boolean }) =>
    renderToStaticMarkup(createElement(VigilanceResult, { answer, askedAt: at("2026-12-27T11:00:00+01:00") * 1000, outing }));

  it("niveau avec sa fin de validité", () => {
    const html = render();
    expect(html).toContain("niveau 3 sur 4 (orange)");
    expect(html).toContain("valable jusqu’au 28/12 à 10 h 00");
    expect(html).not.toContain("plusieurs jours");
  });
  it("sortie dans six jours : ni niveau, ni couleur, ni définition", () => {
    const html = render({ date: "2027-01-02", start: "08:00", severalDays: false });
    expect(html).toContain("le bulletin du 27/12 à 10 h 00 s’arrête le 28/12 à 10 h 00 et ne couvre pas ton départ");
    expect(html).not.toMatch(/sur 4|orange|débordements/);
  });
  it("départ avant la publication du jour même : le niveau reste", () => {
    expect(render({ date: "2026-12-27", start: "07:00", severalDays: false })).toContain("niveau 3 sur 4 (orange)");
  });
  it("sans heure de départ, le jour où le bulletin finit : l'heure manque, le niveau n'est pas donné", () => {
    const html = render({ date: "2026-12-28", start: "", severalDays: false });
    expect(html).toContain("Sans heure de départ");
    expect(html).not.toMatch(/sur 4|orange|débordements/);
  });
  it("sortie de plusieurs jours : la suite n'est pas couverte ; rien de tel pour un seul jour", () => {
    expect(render({ date: "2026-12-27", start: "14:00", severalDays: true })).toContain("s’arrête le 28/12 à 10 h 00 : la suite n’est pas couverte");
    expect(render({ date: "2026-12-27", start: "14:00", severalDays: false })).not.toContain("la suite n’est pas couverte");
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
  it("un échec n'est retenu qu'une minute", async () => {
    let time = PUBLISHED * 1000;
    const fetcher = service(503);
    const relay = createVigilanceRelay({ url: "https://v.exemple.test", fetcher, now: () => time });
    await relay.read(POINT);
    time += 61_000;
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
