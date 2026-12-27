import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { frostBlocks, iceUrl, parseIce, ICE_DAYS } from "@/features/debits-et-glace/logique/ice";

const raw = JSON.parse(readFileSync("tests/fixtures/network/open-meteo-gel-enregistre-2026-12-22.json", "utf8")) as unknown;
const BASE = "https://meteo.exemple.test";
const hours = (temps: Array<number | null>, start = 0) => ({ elevation: 2200, hours: temps.map((temperature, i) => ({ time: start + i * 3600, temperature })) });

describe("repère de gel d'après le modèle", () => {
  it("demande sept jours passés de température de l'air à l'altitude donnée, en heure du méridien d'origine", () => {
    const url = new URL(iceUrl(BASE, { lat: 45.0549, lng: 6.4051 }, 2200));
    expect(url.searchParams.get("hourly")).toBe("temperature_2m");
    expect(url.searchParams.get("past_days")).toBe(String(ICE_DAYS));
    expect(url.searchParams.get("elevation")).toBe("2200");
    expect(url.searchParams.get("timezone")).toBe("GMT");
    expect(url.searchParams.get("latitude")).toBe("45.0549");
  });
  it("arrondit le point à environ 11 m avant l'envoi, comme la prévision météo", () => {
    const url = new URL(iceUrl(BASE, { lat: 45.05494321, lng: 6.40512987 }, null));
    expect(url.searchParams.get("latitude")).toBe("45.0549");
    expect(url.searchParams.get("longitude")).toBe("6.4051");
  });
  it("sans altitude, laisse le service retenir celle de son relief", () => {
    expect(new URL(iceUrl(BASE, { lat: 45, lng: 6 }, null)).searchParams.has("elevation")).toBe(false);
  });
  it("lit la réponse enregistrée : altitude retenue, 192 heures", () => {
    const parsed = parseIce(raw);
    expect(parsed?.elevation).toBe(2200);
    expect(parsed?.hours).toHaveLength(192);
    expect(parsed?.hours[0].temperature).toBe(0.5);
  });
  it("refuse une réponse sans heures ou dans une autre unité", () => {
    expect(parseIce({})).toBeNull();
    expect(parseIce({ hourly: { time: [0], temperature_2m: [1] }, hourly_units: { temperature_2m: "°F" } })).toBeNull();
  });

  it("compte, par tranche de 24 h avant l'heure donnée, le minimum, le maximum et les heures sous 0 °C", () => {
    const now = 48 * 3600 - 1;
    const temps = [...Array(24).fill(-5), ...Array(12).fill(-2), ...Array(12).fill(3)];
    const blocks = frostBlocks(hours(temps), now, 2);
    expect(blocks).toHaveLength(2);
    expect(blocks[0]).toMatchObject({ min: -5, max: -5, hoursBelowZero: 24, hoursKnown: 24, incomplete: false });
    expect(blocks[1]).toMatchObject({ min: -2, max: 3, hoursBelowZero: 12, hoursKnown: 24 });
  });
  it("laisse de côté les heures à venir : le modèle n'est lu que jusqu'à maintenant", () => {
    const blocks = frostBlocks(hours(Array(48).fill(-3)), 24 * 3600 - 1, 1);
    expect(blocks[0].hoursKnown).toBe(24);
  });
  it("signale une tranche incomplète quand des heures manquent, sans les compléter", () => {
    const temps = [...Array(24).fill(null).map((_, i) => (i < 10 ? -4 : null))];
    const [block] = frostBlocks(hours(temps), 24 * 3600 - 1, 1);
    expect(block).toMatchObject({ hoursKnown: 10, hoursBelowZero: 10, incomplete: true });
  });
  it("tranche sans aucune valeur : min et max vides", () => {
    const [block] = frostBlocks(hours(Array(24).fill(null)), 24 * 3600 - 1, 1);
    expect(block).toMatchObject({ min: null, max: null, hoursKnown: 0 });
  });
  it("sur la réponse enregistrée : sept tranches, la plus récente en dernier", () => {
    const parsed = parseIce(raw)!;
    const now = parsed.hours[parsed.hours.length - 1].time;
    const blocks = frostBlocks(parsed, now, 7);
    expect(blocks).toHaveLength(7);
    expect(blocks[6].end).toBeGreaterThan(blocks[0].end);
  });
});
