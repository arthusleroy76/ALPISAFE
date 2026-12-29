import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { parseBra, type Bra } from "@/features/meteo-avalanches/avalanches/logique/bra";
import { braAsBulletin, braLevelForDay, braSource } from "@/features/meteo-avalanches/avalanches/logique/bra-bulletin";
import { crossTrack } from "@/features/meteo-avalanches/avalanches/logique/crossing";
import { bulletinState, type Ring } from "@/features/meteo-avalanches/avalanches/logique/common";
import { observeFrench } from "@/features/alertes/donnees/follow-observe";
import { loadFrenchSource } from "@/features/meteo-avalanches/avalanches/donnees/bra-crossing";
import type { BraAnswer } from "@/features/meteo-avalanches/avalanches/donnees/bra-server";

/** Fixture fictive : bulletin de Belledonne, écrit le 9/12/2026, valable jusqu'au 10/12 18 h, tendance du 11/12. */
const bra = parseBra(readFileSync("tests/fixtures/bra-belledonne.xml", "utf8"))!;
const NOW = Date.parse("2026-12-09T20:00:00Z");

describe("braAsBulletin", () => {
  const bulletin = braAsBulletin(bra);
  it("garde la source, la date et la validité du bulletin", () => {
    expect(bulletin.publishedAt).toBe(bra.publishedAt);
    expect(bulletin.validTo).toBe(bra.validTo);
    expect(bulletin.regions).toEqual(["Belledonne"]);
    expect(bulletinState(bulletin, NOW)).toBe("valable");
  });
  it("cite les pentes du bulletin avec l'altitude du niveau le plus élevé", () => {
    expect(bulletin.problems).toHaveLength(1);
    expect(bulletin.problems[0].aspects).toEqual(bra.aspects);
    expect(bulletin.problems[0].elevationRange).toEqual({ lower: 2100, upper: null, treeline: false });
    expect(bulletin.problems[0].label).toMatch(/degré 3, au-dessus de 2100 m/);
  });
  it("sans altitude exploitable (partie du massif), ne garde que les orientations", () => {
    const partial: Bra = { ...bra, levels: [{ level: 3, where: "partie nord du massif", evolution: null }] };
    expect(braAsBulletin(partial).problems[0].elevationRange).toBeNull();
    expect(braAsBulletin({ ...bra, levels: [{ level: 3, where: null, evolution: null }] }).problems[0].elevationRange).toBeNull();
  });
  it("sans pente citée, aucun problème", () => {
    expect(braAsBulletin({ ...bra, aspects: [] }).problems).toEqual([]);
  });
  it("sans date de publication, ne la remplace pas par la date de rédaction", () => {
    const withoutPublication = braAsBulletin({ ...bra, publishedAt: null });
    expect(withoutPublication.publishedAt).toBeNull();
    expect(withoutPublication.writtenAt).toBe(bra.writtenAt);
  });
  it("lit « en dessous de » comme borne haute", () => {
    const below: Bra = { ...bra, levels: [{ level: 2, where: "en dessous de 1800 m", evolution: null }] };
    expect(braAsBulletin(below).problems[0].elevationRange).toEqual({ lower: null, upper: 1800, treeline: false });
  });
});

describe("croisement avec le bulletin français", () => {
  // Relief fictif : dalle inclinée à 35°, qui descend vers le nord-ouest ou le sud-est.
  const slab = (aspectDown: "NW" | "SE", elevation: number) => ({ lat, lon }: { lat: number; lon: number }) => {
    const metersEast = (lon - 6) * 111_320 * Math.cos((lat * Math.PI) / 180);
    const metersNorth = (lat - 45) * 111_320;
    const gradient = Math.tan((35 * Math.PI) / 180);
    const along = aspectDown === "NW" ? (metersEast - metersNorth) / Math.SQRT2 : -(metersEast - metersNorth) / Math.SQRT2;
    return elevation + gradient * along;
  };
  const track = [[{ lat: 45, lon: 6 }, { lat: 45.0002, lon: 6.0002 }]];

  it("retient une pente d'orientation citée, au-dessus de l'altitude citée", () => {
    const result = crossTrack(track, slab("NW", 2500), [braSource(bra)], NOW);
    expect(result.status).toBe("ok");
    if (result.status === "ok") {
      expect(result.portions.length).toBeGreaterThan(0);
      expect(result.used[0]).toMatchObject({ source: braSource(bra).name, regions: ["Belledonne"] });
    }
  });
  it("n'en retient pas en dessous de l'altitude citée ni sur une orientation non citée", () => {
    const low = crossTrack(track, slab("NW", 1800), [braSource(bra)], NOW);
    expect(low.status === "ok" && low.portions).toEqual([]);
    const south = crossTrack(track, slab("SE", 2500), [braSource(bra)], NOW);
    expect(south.status === "ok" && south.portions).toEqual([]);
  });
  it("un bulletin expiré n'est pas croisé", () => {
    expect(crossTrack(track, slab("NW", 2500), [braSource(bra)], bra.validTo + 1).status).toBe("no-bulletin");
  });
  it("le bulletin français ne passe qu'après les bulletins qui couvrent le point", () => {
    const covering = { name: "SLF", bulletins: [{ ...braAsBulletin(bra), id: "slf", rings: [[[[5, 44], [7, 44], [7, 46], [5, 46], [5, 44]] as Ring]], problems: [] }] };
    expect(crossTrack(track, slab("NW", 2500), [covering, braSource(bra)], NOW).status).toBe("no-aspect");
  });
  it("sans altitude, signale que seule l'orientation est croisée", () => {
    const partial: Bra = { ...bra, levels: [{ level: 3, where: "partie nord du massif", evolution: null }] };
    const result = crossTrack(track, slab("NW", 2500), [braSource(partial)], NOW);
    expect(result.status === "ok" && result.altitudeMissing).toBe(true);
  });
});

describe("braLevelForDay", () => {
  it("niveau maximal : jour de fin de validité ; tendance : jour de la tendance", () => {
    expect(braLevelForDay(bra, "2026-12-10", NOW)).toMatchObject({ level: 3, publishedAt: bra.publishedAt });
    expect(braLevelForDay(bra, "2026-12-11", NOW)).toMatchObject({ level: 2 });
  });
  it("rien pour un autre jour, ni pour un bulletin expiré", () => {
    expect(braLevelForDay(bra, "2026-12-20", NOW)).toBeNull();
    expect(braLevelForDay(bra, "2026-12-10", bra.validTo + 1)).toBeNull();
    expect(braLevelForDay(bra, "pas une date", NOW)).toBeNull();
  });
});

const answerOf = (answer: BraAnswer) => async () => answer;
describe("loadFrenchSource (clé Météo-France absente ou panne)", () => {
  it("rend un état, jamais une erreur ni une valeur inventée", async () => {
    expect(await loadFrenchSource(8, answerOf({ status: "failed" }), NOW)).toEqual({ status: "failed" });
    expect(await loadFrenchSource(8, answerOf({ status: "none" }), NOW)).toEqual({ status: "none" });
    expect(await loadFrenchSource(8, async () => { throw new Error("réseau"); }, NOW)).toEqual({ status: "failed" });
    expect(await loadFrenchSource(8, answerOf({ status: "ok", bulletin: bra, receivedAt: NOW }), bra.validTo + 1)).toEqual({ status: "expired" });
    const ok = await loadFrenchSource(8, answerOf({ status: "ok", bulletin: bra, receivedAt: NOW }), NOW);
    expect(ok.status).toBe("ok");
  });
});

describe("observeFrench", () => {
  it("rend le niveau du jour et les champs du bulletin ; rien à comparer quand la source manque", async () => {
    const answered = answerOf({ status: "ok", bulletin: bra, receivedAt: NOW });
    const found = await observeFrench(8, "2026-12-10", answered, NOW);
    expect(found?.level).toMatchObject({ day: "2026-12-10", level: 3 });
    expect(found?.digest).not.toBeNull();
    expect((await observeFrench(8, "", answered, NOW))?.level).toBeNull();
    expect(await observeFrench(8, "2026-12-10", answerOf({ status: "failed" }), NOW)).toBeNull();
    expect(await observeFrench(8, "2026-12-10", answerOf({ status: "none" }), NOW)).toEqual({ digest: null, level: null });
  });
});
