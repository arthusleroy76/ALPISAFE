import { describe, expect, it } from "vitest";
import { basisOf, EMPTY_PREP, placeKey, PREP_STEPS, prepHref, readPrep, whenKey, type Prep, type WeatherCopy } from "@/features/preparation-sorties/logique/parcours/prep";
import { newDraft } from "@/features/preparation-sorties/logique/parcours/draft";

const place = { kind: "massif" as const, name: "Écrins", where: "France", lat: 44.92, lng: 6.33, zoom: 10.8, source: "alpisafe" as const, url: null };
const slot = { id: "nuit" as const, missing: 0, lowestTemperature: -8, highestTemperature: null, strongestGust: { value: 40, time: 1_800_000_000 }, precipitation: null, snowfall: 0, lowestFreezing: 900, highestFreezing: 1200, phenomena: [{ code: 71, label: "Neige faible", from: 1_800_000_000, to: 1_800_003_600 }] };
const copy: WeatherCopy = { runAt: 1_799_990_000, elevation: 2400, timezone: "Europe/Paris", slots: [slot, { ...slot, id: "matin" }, { ...slot, id: "apres-midi" }, { ...slot, id: "soir" }] };
const full: Prep = {
  place,
  period: null,
  step: "meteo",
  visited: ["lieu", "meteo"],
  later: ["repli"],
  weather: { read: { askedAt: 1_700_000_000_000, day: "2027-01-02", copy }, note: "Vent" },
  terrain: [{ id: "n1", kind: "terrain", text: "Neige dure", observedOn: "2026-12-11", area: "Col", source: "Ami", addedOn: "2026-12-23", signs: [] }],
  bulletins: {},
  access: "Car",
  night: { planned: true, hut: "Refuge fictif", booking: "complet", bookedFor: "2027-01-02", bookedHut: "" },
  triggers: "Vent fort",
  basis: { meteo: { place: placeKey(place), placeName: "Écrins", when: "2027-01-02" } },
  checked: { repli: 1_700_000_000_000 },
  checkedFor: { repli: "abc" },
};

describe("préparation relue du stockage", () => {
  it("se relit à l'identique", () => {
    expect(readPrep(JSON.parse(JSON.stringify(full)))).toEqual(full);
  });

  it("rend null pour ce qui n'est pas un objet", () => {
    for (const value of [null, undefined, 3, "x", []]) expect(readPrep(value)).toBeNull();
  });

  it("complète un objet vide", () => {
    expect(readPrep({})).toEqual(EMPTY_PREP);
  });

  it("écarte un lieu aux coordonnées impossibles", () => {
    for (const bad of [{ lat: 91 }, { lng: 181 }, { lat: Number.NaN }, { lng: "6" }, { name: "" }, { kind: "autre" }, { source: "autre" }]) {
      expect(readPrep({ ...full, place: { ...place, ...bad } })?.place).toBeNull();
    }
  });

  it("n'accepte qu'une adresse https", () => {
    expect(readPrep({ ...full, place: { ...place, url: "javascript:alert(1)" } })?.place?.url).toBeNull();
    expect(readPrep({ ...full, place: { ...place, url: "http://exemple.fr" } })?.place?.url).toBeNull();
    expect(readPrep({ ...full, place: { ...place, url: "https://www.camptocamp.org/routes/1" } })?.place?.url).toBe("https://www.camptocamp.org/routes/1");
  });

  it("borne les textes et les listes, écarte les dates et les notes abîmées", () => {
    const read = readPrep({
      ...full,
      access: "a".repeat(5000),
      period: { from: "2027-01-05", to: "2027-01-01" },
      visited: ["lieu", "lieu", "inconnue", 3],
      step: "nulle-part",
      weather: { read: { askedAt: "x", day: "2027-13-01" }, note: 4 },
      terrain: [{ text: "" }, "x", ...Array.from({ length: 80 }, (_, i) => ({ id: `n${i}`, kind: "perso", text: "ok", observedOn: "pas une date" }))],
      night: { planned: "oui", booking: "?", bookedFor: "2027-02-31", bookedHut: "" },
      basis: { meteo: { place: 3 }, inconnue: full.basis.meteo },
      checked: { repli: "hier", inconnue: 3 },
      checkedFor: { repli: 4 },
    })!;
    expect(read.access.length).toBe(600);
    expect(read.period).toBeNull();
    expect(read.visited).toEqual(["lieu"]);
    expect(read.step).toBe("lieu");
    expect(read.weather).toEqual({ read: null, note: "" });
    expect(read.terrain).toHaveLength(50);
    expect(read.terrain[0].observedOn).toBe("");
    expect(read.night).toEqual({ planned: null, hut: "", booking: "a-faire", bookedFor: "", bookedHut: "" });
    expect(read.basis).toEqual({});
    expect([read.checked, read.checkedFor]).toEqual([{}, {}]);
  });

  it("garde l'heure et le jour quand la copie de la prévision est abîmée", () => {
    const { askedAt, day } = full.weather.read!;
    for (const bad of [4, { ...copy, slots: [slot] }, { ...copy, timezone: "Nulle/Part" }, { ...copy, slots: copy.slots.map((s) => ({ ...s, strongestGust: "?" })) }]) {
      expect(readPrep({ ...full, weather: { read: { askedAt, day, copy: bad }, note: "" } })?.weather.read).toEqual({ askedAt, day, copy: null });
    }
  });
});

describe("clés, base et adresses", () => {
  it("donne la même clé au même point, et une clé vide sans lieu", () => {
    expect(placeKey(place)).toBe(placeKey({ ...place, name: "Autre" }));
    expect(placeKey(place)).not.toBe(placeKey({ ...place, lat: 45 }));
    expect(placeKey(null)).toBe("");
  });

  it("écrit la date, la période ou rien", () => {
    expect(whenKey("2027-01-02", null)).toBe("2027-01-02");
    expect(whenKey("", { from: "2027-01-02", to: "2027-01-05" })).toBe("2027-01-02/2027-01-05");
    expect(whenKey("", null)).toBe("");
    expect(whenKey("2027-02-31", null)).toBe("");
  });

  it("résume ce qui vaut maintenant", () => {
    const outing = newDraft(place, new Date("2026-12-23T10:00:00Z"), "s1");
    expect(basisOf(outing)).toEqual({ place: placeKey(place), placeName: "Écrins", when: "" });
  });

  it("mène à la bonne page", () => {
    expect(prepHref("lieu")).toBe("/fr/preparer");
    expect(prepHref("meteo")).toBe("/fr/preparer/meteo");
    expect(prepHref("lieu", "a b")).toBe("/fr/preparer?sortie=a%20b");
    expect(prepHref("relire", "s1")).toBe("/fr/preparer/relire?sortie=s1");
  });

  it("a six étapes dans l'ordre", () => {
    expect(PREP_STEPS.map((step) => step.id)).toEqual(["lieu", "meteo", "conditions", "organisation", "repli", "relire"]);
  });
});
