import { describe, expect, it, vi } from "vitest";
import { remaining } from "@/features/carnet/logique/lectures";
import { remainingLine } from "@/features/carnet/logique/reste";
import { decide } from "@/features/preparation-sorties/logique/parcours/decision-finale";
import { placeKey } from "@/features/preparation-sorties/logique/parcours/prep";
import { trackKey } from "@/features/preparation-sorties/logique/parcours/terrain";
import { topStale } from "@/features/preparation-sorties/logique/parcours/weather-top";
import type { ZoneEntry } from "@/features/preparation-sorties/logique/parcours/zones";
import type { SavedOuting } from "@/features/preparation-sorties/logique/sortie/saved";
import { PLACE, sortie } from "./sorties";

vi.mock("@/features/preparation-sorties/logique/parcours/weather-top", async (load) => {
  const real = await load<typeof import("@/features/preparation-sorties/logique/parcours/weather-top")>();
  return { ...real, topStale: vi.fn(real.topStale) };
});

const TRACK = "<gpx/>";
const NOW = Date.parse("2027-01-10T12:00:00Z");
const HOUR = 3_600_000;

const bare = () => sortie("a", { date: "2027-01-20" });
const written = (): SavedOuting => {
  const outing = bare();
  return {
    ...outing,
    timing: { ...outing.timing, start: "07:00" },
    prep: {
      ...outing.prep!,
      weather: { read: { askedAt: NOW - 3 * HOUR, day: "2027-01-20", copy: null }, note: "" },
      basis: { meteo: { place: placeKey(PLACE), placeName: PLACE.name, when: "2027-01-20" } },
      terrain: [{ id: "t", kind: "perso", text: "Fictif", observedOn: "", area: "", source: "", addedOn: "", signs: [] }],
      triggers: "Vent fort",
      bulletins: { slf: { service: "slf", zone: "Zone fictive", authors: [], place: placeKey(PLACE), readAt: NOW - 50 * HOUR, publishedAt: null, validFrom: null, validTo: NOW - HOUR, ratings: [], problems: [], aspects: [], warning: "" } },
    },
  };
};

const zone = (patch: Partial<ZoneEntry> = {}): ZoneEntry => ({
  key: "slf:1", service: "slf", name: "Zone fictive", order: 0, track: trackKey(TRACK), day: "2027-01-20", readAt: NOW - 2 * HOUR, lengthM: 1000, totalM: 2000, high: true, status: "lu",
  extract: { service: "slf", zone: "Zone fictive", authors: [], place: "zone", readAt: NOW - 2 * HOUR, publishedAt: null, validFrom: null, validTo: Date.parse("2027-01-30T17:00:00Z"), ratings: [], problems: [], aspects: [], warning: "" },
  ...patch,
});
const zoned = (...entries: ZoneEntry[]): SavedOuting => {
  const outing = bare();
  return { ...outing, main: { fileName: "f.gpx", text: TRACK, demo: false }, prep: { ...outing.prep!, zones: Object.fromEntries(entries.map((item) => [item.key, item])) } };
};

describe("bulletins de zones et valeurs périmées", () => {
  it("liste les zones lues, même sans autre lecture", () => {
    const { reads } = remaining(zoned(zone()), NOW);
    expect(reads).toHaveLength(1);
    expect(reads[0]).toMatch(/^Bulletin SLF, Suisse, Zone fictive lu le 10 janvier à .+, il y a 2 h\.$/);
  });
  it("dit la zone expirée, qui ne couvre pas le jour, ou lue pour une autre trace", () => {
    const old = zone().extract!;
    const expired = remaining(zoned(zone({ extract: { ...old, validTo: NOW - HOUR } })), NOW).reads[0];
    expect(expired).toContain("Sa validité est passée.");
    expect(expired).toContain("Il ne couvre pas le jour de ta sortie.");
    expect(remaining(zoned(zone({ extract: { ...old, validTo: NOW + HOUR } })), NOW).reads[0]).toContain("Il ne couvre pas le jour de ta sortie.");
    expect(remaining(zoned(zone({ track: "autre" })), NOW).reads[0]).toContain("Lue pour une autre trace ou un autre jour");
  });
  it("dit une zone sans bulletin, sans la confondre avec une absence de lecture", () => {
    const { reads } = remaining(zoned(zone({ status: "panne", extract: null })), NOW);
    expect(reads[0]).toContain("Le service n’a pas répondu.");
    expect(reads.join(" ")).not.toContain("Aucune prévision");
  });
  it("dit d'un bulletin du lieu qu'il ne couvre pas le jour", () => {
    const outing = written();
    const later = { ...outing, prep: { ...outing.prep!, bulletins: { slf: { ...outing.prep!.bulletins.slf!, validTo: NOW + HOUR } } } };
    expect(remaining(later, NOW).reads[1]).toMatch(/ Il ne couvre pas le jour de ta sortie\.$/);
  });
  it("des valeurs au point haut périmées le disent", () => {
    const outing = written();
    const top = { askedAt: NOW - HOUR, place: "autre", track: "autre", day: "2027-01-20", values: [] };
    vi.mocked(topStale).mockReturnValueOnce(true);
    expect(remaining({ ...outing, prep: { ...outing.prep!, top } }, NOW).reads.join(" ")).toContain("Elles ne correspondent plus à la sortie.");
  });
});

describe("reste à voir", () => {
  it("nomme les étapes sans contenu avec les mots du parcours", () => {
    const { steps, reads } = remaining(bare(), NOW);
    expect(steps.map((step) => step.id)).toEqual(["meteo", "conditions", "organisation", "repli"]);
    expect(steps[0].detail).toBe("Date fixée, prévision pas encore lue.");
    expect(reads).toEqual(["Aucune prévision ni bulletin gardés."]);
  });
  it("plus rien : ne liste que ce qui a été lu, avec son âge et son heure", () => {
    const { steps, reads } = remaining(written(), NOW);
    expect(steps).toEqual([]);
    expect(reads[0]).toMatch(/^Prévision lue le 10 janvier à \d+\sh\s00, il y a 3 h\.$/);
    expect(reads[1]).toMatch(/^Bulletin .+ lu le 8 janvier à \d+\sh\s00, il y a 2 jours\. Sa validité est passée\. Il ne couvre pas le jour de ta sortie\.$/);
    expect(JSON.stringify({ steps, reads })).not.toMatch(/prêt|complet|\d+\/\d+|%|sûr/i);
  });
  it("une étape à revoir le dit, avec sa raison", () => {
    const outing = written();
    const moved = { ...outing, details: { ...outing.details, date: "2027-01-25" } };
    const step = remaining(moved, NOW).steps.find((item) => item.id === "meteo")!;
    expect(step.word).toBe("À revoir");
    expect(step.detail).toContain("Prévision lue pour le");
  });
  it("un bulletin lu pour un autre lieu n'est pas cité", () => {
    const outing = written();
    const elsewhere = { ...outing, prep: { ...outing.prep!, place: { ...PLACE, name: "Ailleurs", lat: 46 } } };
    expect(remaining(elsewhere, NOW).reads.join(" ")).not.toContain("Bulletin");
  });
  it("affiche la décision avec sa date, et la dit ancienne si la sortie a changé", () => {
    const decided = decide(written(), "maintenue", NOW);
    expect(remaining(decided, NOW).decision).toEqual({ text: "Je la maintiens. Choisi le dimanche 10 janvier.", stale: null });
    const moved = { ...decided, details: { ...decided.details, date: "2027-01-25" } };
    expect(remaining(moved, NOW).decision?.stale).toContain("avant ce changement");
    const postponed = { ...decided, prep: { ...decided.prep!, decision: { ...decided.prep!.decision!, choice: null, change: "Partir plus tôt" } } };
    expect(remaining(postponed, NOW).decision).toBeNull();
  });
  it("tient en une ligne pour les autres sorties", () => {
    expect(remainingLine(bare())).toBe("Reste à voir : Météo, Conditions, Organisation, Repli.");
    expect(remainingLine(written())).toBe("");
  });
});
