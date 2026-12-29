import { describe, expect, it } from "vitest";
import { checkStep, newDraft, withContent, withDays, withTrack, withWhen } from "@/features/preparation-sorties/logique/parcours/draft";
import { stepSignature, type PrepPlace } from "@/features/preparation-sorties/logique/parcours/prep";
import { buildReview } from "@/features/preparation-sorties/logique/parcours/review";
import { prepStates } from "@/features/preparation-sorties/logique/parcours/states";
import { areaKey, zonesKept } from "@/features/preparation-sorties/logique/secours/area";
import { withRescue } from "@/features/preparation-sorties/logique/secours/contact";
import { familyMessage } from "@/features/preparation-sorties/logique/secours/fiche";
import { readSavedOuting, type SavedOuting } from "@/features/preparation-sorties/logique/sortie/saved";
import { frHoraire } from "@/shared/i18n/fr-horaire";

const place: PrepPlace = { kind: "gpx", name: "Fixture", where: "", lat: 45, lng: 6, zoom: 12, source: "gpx", url: null };
const now = new Date("2027-01-01T10:00:00Z");
const gpx = `<gpx version="1.1"><trk><trkseg><trkpt lat="45.1" lon="6.2"><ele>1500</ele></trkpt><trkpt lat="45.12" lon="6.22"><ele>2100</ele></trkpt><trkpt lat="45.101" lon="6.201"><ele>1510</ele></trkpt></trkseg></trk></gpx>`;
const base = withContent(
  withWhen(withTrack(newDraft(place, now, "s1"), { fileName: "a.gpx", text: gpx, demo: false }, place), { date: "2027-02-14" }),
  "organisation",
  { prep: { access: "Car" }, timing: { start: "07:00" } },
);
const planned = withContent(base, "repli", { prep: { triggers: "Vent" } });
const STEPS = ["organisation", "repli"] as const;
const checkedBoth = (source: SavedOuting) => checkStep(checkStep(source, "organisation", 1), "repli", 1);
const states = (source: SavedOuting) => STEPS.map((step) => prepStates(source)[step].state);
const reread = (source: SavedOuting) => readSavedOuting(JSON.parse(JSON.stringify(source)))!;
/** Comme avant cette version : l'empreinte sans le nombre de jours ni marque. */
const legacy = (source: SavedOuting): SavedOuting => ({
  ...source,
  prep: { ...source.prep!, checked: { organisation: 1, repli: 1 }, checkedFor: Object.fromEntries(STEPS.map((step) => [step, stepSignature({ ...source, details: { ...source.details, days: "" } }, step)])) },
});

describe("coches et nombre de jours", () => {
  it("effacer puis retaper le même nombre ne perd pas les coches", () => {
    const two = checkedBoth(withDays(planned, "2"));
    expect(states(two)).toEqual(["verifiee", "verifiee"]);
    const erased = withDays(two, "");
    expect(states(erased)).not.toContain("verifiee");
    expect(states(withDays(erased, "2"))).toEqual(["verifiee", "verifiee"]);
  });

  it("garde la coche d'une ancienne sortie de plusieurs jours, jusqu'au changement des jours", () => {
    const old = reread(legacy({ ...planned, details: { ...planned.details, days: "3" } }));
    expect(states(old)).toEqual(["verifiee", "verifiee"]);
    expect(states(reread(old))).toEqual(["verifiee", "verifiee"]);
    expect(states(withDays(old, "2"))).not.toContain("verifiee");
  });

  it("la retire quand les jours changent sur la carte, ancienne ou nouvelle, même après relecture", () => {
    for (const source of [reread(legacy(planned)), reread(checkedBoth(planned))]) {
      const moved = reread({ ...source, details: { ...source.details, days: "3" } });
      expect(states(moved)).not.toContain("verifiee");
    }
  });
});

describe("nombre de jours illisible", () => {
  const wrong = withDays(planned, "3 j");

  it("est à vérifier, avec le lien vers Lieu et date", () => {
    expect(buildReview(wrong, now).toCheck).toContainEqual(expect.objectContaining({ id: "jours", step: "lieu", action: "Modifier" }));
    expect(buildReview(withDays(planned, "3"), now).toCheck.map((line) => line.id)).not.toContain("jours");
  });

  it("ne fait dire au message au proche ni un jour ni un retour", () => {
    const message = familyMessage(wrong, ["france"], now);
    expect(message).not.toMatch(/\bjours?\b|Retour au départ/);
  });
});

describe("zones gardées", () => {
  const unversioned = (outing: SavedOuting) => areaKey(outing).replace(/^\d\|/, "");
  const kept = (key: string) => withRescue(base, { area: { key, zones: ["suisse"] } });

  it("versionne la clé pour les recalculer, sans perdre les anciennes hors ligne", () => {
    expect(areaKey(base)).toMatch(/^2\|/);
    expect(zonesKept(kept(unversioned(base)))).toEqual(["suisse"]);
    expect(zonesKept(kept(areaKey(base)))).toEqual(["suisse"]);
    expect(zonesKept(kept("autre|lieu"))).toEqual([]);
    expect(reread(kept(areaKey(base))).prep?.rescue?.area?.key).toBe(areaKey(base));
  });
});

describe("repères nombreux", () => {
  it("nomme les trois premiers et compte le reste", () => {
    const names = Array.from({ length: 40 }, (_, i) => `R${i + 1}`);
    expect(frHoraire.takeMarks(names)).toBe("Reprendre les 40 repères du fichier : R1, R2, R3 et 37 autres");
    expect(frHoraire.takeMarks(names.slice(0, 4))).toBe("Reprendre les 4 repères du fichier : R1, R2, R3 et 1 autre");
    expect(frHoraire.takeMarks(names.slice(0, 3))).toBe("Reprendre les 3 repères du fichier : R1, R2, R3");
  });
});
