import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { describeGlacierChanges, SWISS_INVENTORY, type GlacierData } from "@/features/climat-glaciers/glacier-changes";
import { parseGpx } from "@/shared/gpx/parse";
import { buildBriefing } from "@/features/preparation-sorties/logique/sortie/briefing";
import { EMPTY_DETAILS } from "@/features/preparation-sorties/logique/sortie/details";
import { EMPTY_RATING } from "@/features/preparation-sorties/logique/sortie/rating";
import { EMPTY_PLAN_B } from "@/features/preparation-sorties/logique/sortie/turnaround";
import { fr } from "@/shared/i18n/fr";

const fixture = (name: string) => parseGpx(readFileSync(`tests/fixtures/${name}`, "utf8"));
const climb = fixture("montee-fictive.gpx");

const base = { gpx: climb, rating: EMPTY_RATING, details: EMPTY_DETAILS, planB: EMPTY_PLAN_B, madeOn: "2026-12-15" };

describe("buildBriefing", () => {
  it("liste les manques dans l'ordre de la fiche", () => {
    const { toVerify } = buildBriefing({ ...base, details: { ...EMPTY_DETAILS, days: "40" } });
    expect(toVerify).toEqual([
      fr.sheet.verify.noRating,
      fr.sheet.verify.unreadableDays,
      fr.sheet.verify.noDate,
      fr.sheet.verify.noTurnaround,
    ]);
  });
  it("dit la cotation sans source, puis une sortie complète ne laisse rien à vérifier", () => {
    const rated = { ...EMPTY_RATING, activity: "randonnee" as const, grade: "T2" };
    const { toVerify } = buildBriefing({ ...base, rating: rated });
    expect(toVerify).toContain(fr.sheet.verify.noSource);
    const complete = buildBriefing({
      ...base,
      rating: { ...rated, source: "Topo" },
      details: { ...EMPTY_DETAILS, date: "2026-12-20", days: "1" },
      planB: { checkpoint: "depart", limit: "", note: "" },
    });
    expect(complete.toVerify).toEqual([]);
  });
  it("hors de la zone suisse des glaciers, dit que rien n'est branché, sans glaciers à proximité", () => {
    const { changes } = buildBriefing(base);
    expect(changes).toEqual({ kind: "outside" });
  });
  it("dans la zone suisse des glaciers sans contours lus, dit qu'ils n'ont pas pu être lus", () => {
    const zinal = fixture("glacier-zinal-fictif.gpx");
    const { changes } = buildBriefing({ ...base, gpx: zinal });
    expect(changes).toEqual({ kind: "unread" });
  });
  it("dans la zone suisse des glaciers avec des contours, compare les glaciers proches", () => {
    const zinal = fixture("glacier-zinal-fictif.gpx");
    const point = zinal.segments[0].points[0];
    const square = [[point.lon - 0.001, point.lat - 0.001], [point.lon + 0.001, point.lat - 0.001], [point.lon + 0.001, point.lat + 0.001], [point.lon - 0.001, point.lat + 0.001], [point.lon - 0.001, point.lat - 0.001]];
    const glaciers: GlacierData = { inventory: SWISS_INVENTORY,
      old: [{ id: "A55f-19", geometry: { type: "Polygon", coordinates: [square] } }],
      new: [{ id: "A55f-19", name: "Glacier fictif", areaKm2: 1, geometry: { type: "Polygon", coordinates: [square] } }],
      fronts: {},
    };
    const { changes } = buildBriefing({ ...base, gpx: zinal, changes: describeGlacierChanges(zinal, [glaciers]) });
    expect(changes.kind).toBe("comparisons");
    if (changes.kind === "comparisons") expect(changes.lines[0]).toContain("Glacier fictif");
  });
});
