import type { Claim } from "@/features/refuges/logique/catalogue/claims";
import type { Structure } from "@/features/refuges/logique/catalogue/structure";

export const TODAY = "2026-12-25";

export const claim = (part: Partial<Claim> & Pick<Claim, "field" | "value">): Claim => ({
  source: "osm", sourceDate: "2026-12-20", collectedOn: TODAY, confirmedOn: "2026-12-24",
  author: null, level: "declare", validDays: null, ...part,
});

export const structure = (part: Partial<Structure> = {}): Structure => ({
  id: "r1", name: "Refuge d'essai", otherNames: [], category: "refuge", lat: 45.5, lng: 6.5, altitude: 2000,
  countries: ["FR"], region: null, massif: null, references: [], claims: [], missingSince: null, ...part,
});
