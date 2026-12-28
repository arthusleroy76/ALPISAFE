import { describe, expect, it } from "vitest";
import { emptyInput, toObservation, validate, warnings } from "@/features/communaute/logique/observation";
import { input, local } from "./exemple";

const now = Date.parse(local(27, 12, 0));

describe("champs obligatoires", () => {
  it("réclame heure, mode, point, altitude, orientation et une ligne renseignée", () => {
    expect(validate(emptyInput(), now)).toEqual(["time", "mode", "point", "altitude", "aspect", "findings"]);
    expect(validate(input(), now)).toEqual([]);
  });

  it.each([
    ["un non", { signs: { woum: "no" as const } }],
    ["une visibilité", { signs: {}, visibility: "bad" as const }],
    ["un vent", { signs: {}, wind: "strong" as const }],
    ["une difficulté", { signs: {}, difficulties: ["ice" as const] }],
  ])("accepte %s comme ligne renseignée", (_, over) => {
    expect(validate(input(over), now)).toEqual([]);
  });

  it("refuse une heure future, même de cinq minutes", () => {
    expect(validate(input({ observedAt: local(27, 12, 5) }), now)).toEqual(["future"]);
  });

  it("refuse une altitude hors des Alpes", () => {
    expect(validate(input({ altitudeM: 9000 }), now)).toEqual(["altitude"]);
  });
});

describe("format enregistré", () => {
  it("arrondit position, altitude et heure", () => {
    const kept = toObservation(input({ point: { lat: 45.92345678, lng: 6.87044999 }, altitudeM: 2338, observedAt: local(27, 10, 28) }), "a", []);
    expect(kept.point).toEqual({ lat: 45.923, lng: 6.87 });
    expect(kept.altitudeM).toBe(2350);
    expect(kept.observedAt).toBe(local(27, 10, 15));
  });

  it("ne garde pas le détail d'un signe qui n'est pas « oui »", () => {
    const kept = toObservation(input({
      signs: { avalanche: "no", windSlab: "no" },
      avalanche: { type: "slab", size: "large", age: "today", trigger: "natural" },
      windSlab: ["drifting"], wet: ["rain"], snow: { cm: 30, since: "24h" },
    }), "a", []);
    expect(kept.avalanche).toEqual({ type: "unknown", size: "unknown", age: "unknown", trigger: "unknown" });
    expect(kept.windSlab).toEqual([]);
    expect(kept.wet).toEqual([]);
    expect(kept.snow).toEqual({ cm: null, since: "unknown" });
  });

  it("coupe la description à 500 caractères et garde trois photos au plus", () => {
    const photo = new Blob(["x"]);
    const kept = toObservation(input({ note: "a".repeat(600) }), "a", [photo, photo, photo, photo]);
    expect(kept.note).toHaveLength(500);
    expect(kept.photos).toHaveLength(3);
  });
});

describe("incohérences signalées sans bloquer", () => {
  it("n'en trouve aucune sur une observation ordinaire", () => {
    expect(warnings(input(), now, 2300)).toEqual([]);
  });

  it("date de plus de 7 jours", () => {
    expect(warnings(input({ observedAt: local(20, 11, 0) }), now, null)).toEqual(["old"]);
    expect(warnings(input({ observedAt: local(20, 12, 0) }), now, null)).toEqual([]);
  });

  it("altitude à plus de 200 m du relief", () => {
    expect(warnings(input(), now, 2150)).toEqual([]);
    expect(warnings(input(), now, 2100)).toEqual(["relief"]);
  });

  it("neige fraîche au-delà de 200 cm", () => {
    const signs = { newSnow: "yes" as const };
    expect(warnings(input({ signs, snow: { cm: 200, since: "24h" } }), now, null)).toEqual([]);
    expect(warnings(input({ signs, snow: { cm: 201, since: "24h" } }), now, null)).toEqual(["snow"]);
  });

  it("« woum » ou fissures vus de loin", () => {
    expect(warnings(input({ signs: { woum: "yes" } }), now, null)).toEqual(["farSound"]);
    expect(warnings(input({ signs: { cracks: "yes" }, mode: "near" }), now, null)).toEqual([]);
  });
});
