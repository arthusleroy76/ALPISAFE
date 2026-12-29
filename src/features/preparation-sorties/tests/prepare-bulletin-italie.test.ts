import { describe, expect, it } from "vitest";
import type { Bulletin } from "@/features/meteo-avalanches/avalanches/logique/common";
import { mergeOutings } from "@/features/preparation-sorties/logique/sortie/merge";
import { readSavedOuting } from "@/features/preparation-sorties/logique/sortie/saved";
import { BULLETIN_SERVICES, BULLETIN_ZONES, bulletinStanding, extractAt } from "@/features/preparation-sorties/logique/parcours/bulletin";
import { newDraft, withBulletinRead, withContent } from "@/features/preparation-sorties/logique/parcours/draft";
import type { PrepPlace } from "@/features/preparation-sorties/logique/parcours/prep";
import { buildReview } from "@/features/preparation-sorties/logique/parcours/review";

const place: PrepPlace = { kind: "lieu", name: "Point fictif", where: "Italie", lat: 45.9, lng: 7.3, zoom: 11, source: "osm", url: null };
const now = Date.parse("2026-12-28T18:00:00+01:00");
const zone: Bulletin = {
  id: "fictif", publishedAt: now - 3_600_000, validFrom: now - 3_600_000, validTo: Date.parse("2026-12-29T23:30:00Z"),
  nextUpdate: null, regions: ["Zone fictive"], ratings: [{ level: 3, word: "marqué", subdivision: "", period: "all_day", elevation: null }],
  problems: [], rings: [[[[6, 45], [8, 45], [8, 47], [6, 47], [6, 45]]]],
};
const draft = () => newDraft(place, new Date(now), "s1");
const aineva = () => extractAt("aineva", [zone], place, now, ["Regione Autonoma Valle d’Aosta"])!;
const aran = () => extractAt("aran", [zone], place, now)!;

describe("bulletins AINEVA et Val d'Aran gardés", () => {
  it("font partie des services gardés, à l'heure de Rome et de Madrid", () => {
    expect(BULLETIN_SERVICES).toEqual(["slf", "euregio", "france", "aineva", "aran"]);
    expect(BULLETIN_ZONES).toMatchObject({ aineva: "Europe/Rome", aran: "Europe/Madrid" });
    expect(aineva()).toMatchObject({ service: "aineva", authors: ["Regione Autonoma Valle d’Aosta"], zone: "Zone fictive" });
    // Fin à 0 h 30 le 30 à Madrid : le 30 est couvert.
    expect(bulletinStanding(aran(), "2026-12-30", now).covers).toBe(true);
    expect(bulletinStanding(aran(), "2026-12-31", now).covers).toBe(false);
  });

  it("se relisent, se fusionnent et reviennent dans Relire", () => {
    const base = draft();
    const mine = withBulletinRead(base, aineva());
    const stored = withBulletinRead(withContent(base, "repli", { prep: { triggers: "Vent" } }), aran());
    const merged = mergeOutings(base, mine, stored, new Date(now).toISOString());
    expect(Object.keys(merged.prep!.bulletins).sort()).toEqual(["aineva", "aran"]);
    expect(readSavedOuting(JSON.parse(JSON.stringify(merged)))?.prep?.bulletins).toEqual(merged.prep!.bulletins);
    expect(buildReview(merged, new Date(now)).bulletins.shown.map((b) => b.service)).toEqual(["aineva", "aran"]);
  });
});
