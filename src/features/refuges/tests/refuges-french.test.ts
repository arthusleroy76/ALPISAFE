/** Le français sorti des mots et de `texts.ts` doit rester mot pour mot celui d'avant les cinq langues. */
import { describe, expect, it } from "vitest";
import { catalogueTexts as t, officialTexts as o, refugeLabels as l } from "@/shared/i18n/fr-refuges-catalogue";
import type { Claim, ClaimField } from "@/features/refuges/logique/catalogue/claims";
import type { OfficialRecord } from "@/features/refuges/logique/catalogue/officiel";
import { claim } from "./fixtures-catalogue";

const HOURS = ["24/7", "Jun-Sep", "Jun 15-Sep 15", "Jun 15-30", "Apr-Oct", "Aug-Oct", "Jun 1-Sep 30", "Jan-Mar, Jun-Sep", "Jun 20-Sep 20; Dec 26-Jan 3", "Mo-Su 08:00-20:00", "Jun 30-15"];
const COUNTS = [0, 1, 2, 30, 1234, 15620];

/** Les phrases fixes d'avant : celles venues depuis (gabarits de `texts.ts`) ne se comparent pas ici. */
const TEXTS = ["allCountries", "allMassifs", "altitudeMax", "altitudeMin", "anyValue", "aroundMe", "back", "categories", "confirmation", "country", "empty", "failed", "filters", "forget", "fromSource", "intro", "lastKnownLabel", "lastKnownSeveral", "list", "loading", "locating", "mapDown", "mapLoading", "massif", "missing", "more", "neverConfirmed", "noScript", "noWebgl", "opening", "outside", "positionFailed", "positionNote", "positionRefused", "reliability", "reset", "retry", "reunited", "search", "searchHint", "services", "severalSites", "sheetFailed", "sources", "statesTitle", "title", "unknown", "unknownSheet", "winterRoom", "winterRoomHint", "you", "zoomIn", "zoomOut"] as const;
const OFFICIAL = ["credits", "failed", "loading", "none", "sacSheet", "title", "uncovered", "unusable"] as const;
const strings = <T extends object>(from: T, keys: readonly (keyof T)[]) => Object.fromEntries(keys.map((key) => [key, from[key]]));

function sample() {
  const claims: Claim[] = [
    ...HOURS.map((value) => claim({ field: "periodeHabituelle", value })),
    ...["capacite", "capaciteHiver"].flatMap((field) => ["1", "8", "1200"].map((value) => claim({ field: field as ClaimField, value }))),
    ...["oui", "non"].map((value) => claim({ field: "douche", value })),
    ...(Object.entries(l.values) as [ClaimField, Record<string, string>][]).flatMap(([field, values]) => Object.keys(values).map((value) => claim({ field, value }))),
    claim({ field: "exploitant", value: "CAF" }),
  ];
  const records = (["ign", "trente", "venetie", "swisstopo"] as const).flatMap((source) =>
    ["", "Refuge gardé", "Refuge non gardé", "Abri de montagne", "Cabane", "Bergerie", "RIFUGIO ALPINO", "RIFUGIO ESCURSIONISTICO", "BIVACCO", "Bivacco", "Casera"].flatMap((nature) =>
      [null, "2026-01-01"].map((confirmedOn) => ({ source, nature, confirmedOn, date: "2025-03-01" }) as OfficialRecord)));
  return {
    labels: {
      states: l.states, values: l.values, reliability: l.reliability, categories: l.categories, notRescue: l.notRescue, sheet: l.sheet, href: l.sheetHref("r1"),
      unnamed: Object.keys(l.categories).map((c) => l.unnamed(c as keyof typeof l.categories)),
      altitude: [null, 0, 950, 4807, 12345].map(l.altitude), credit: [null, "1er mai 2026"].map(l.credit),
    },
    texts: {
      strings: strings(t, TEXTS),
      facts: t.facts,
      filtersActive: COUNTS.map(t.filtersActive), inView: COUNTS.map(t.inView), inViewFromCentre: COUNTS.map(t.inViewFromCentre), everywhere: COUNTS.map(t.everywhere), unknownAltitude: COUNTS.map(t.unknownAltitude),
      countries: ["AD", "AT", "CH", "DE", "ES", "FR", "IT", "LI", "SI"].map(t.countryName),
      distance: [0, 4, 995, 999, 1000, 1549, 12345, 1234567].map(t.distance),
      otherNames: [t.otherNames(["A"]), t.otherNames(["A", "B", "C"])], coordinates: t.coordinates(45.123456, 6.5),
      state: t.state("ouverture", { value: "ferme" } as Parameters<typeof t.state>[1]),
      when: claims.map(t.when).concat([
        t.when(claim({ field: "eau", value: "oui", confirmedOn: "2026-12-01", source: "refuges.info" })),
        t.when(claim({ field: "eau", value: "oui", confirmedOn: null, sourceDate: null })),
      ]),
      valueOf: claims.map(t.valueOf),
      confirmedOn: [t.confirmedOn(["douche"], "2026-05-01"), t.confirmedOn(["ouverture", "capacite", "douche", "capacite"], "2026-12-11")],
      sourceName: [t.sourceName("osm"), t.sourceName("refuges.info")],
      reference: [t.reference(null, "2026-12-01"), t.reference("2025-01-01", "2026-12-01")],
      missingSince: t.missingSince("2026-02-01"), date: t.date("2026-08-31"),
    },
    official: {
      strings: strings(o, OFFICIAL),
      records: records.map((record) => [o.nature(record), o.natureNote(record), o.date(record)]),
      altitude: [o.altitude(950), o.altitude(2800)], distance: [o.distance(4), o.distance(1200)],
    },
  };
}

describe("français inchangé", () => {
  it("les mêmes mots, dates, nombres et pluriels", () => {
    expect(sample()).toMatchSnapshot();
  });

  // Seule phrase réécrite : elle ne s'accorde plus, pour se traduire telle quelle.
  it("états inconnus : une phrase simple", () => {
    expect(t.unknownStates([])).toBe("Information inconnue aujourd’hui pour toutes les structures : ouverture, gardiennage et espace hiver.");
    expect(t.unknownStates(["gardiennage", "espaceHiver"])).toBe("Information inconnue aujourd’hui pour toutes les structures : ouverture.");
    expect(t.unknownStates(["ouverture", "gardiennage", "espaceHiver"])).toBe("");
  });

  it("la limite de la capacité d’hiver vaut pour tout nombre", () => {
    expect([1, 6, 176].map((count) => t.limit("capaciteHiver", String(count)))).toEqual(Array(3).fill("Cela ne dit ni quand il est ouvert ni s’il y reste de la place."));
  });
});
