import { describe, expect, it } from "vitest";
import { checkStep, chooseHut, newDraft, resume, withContent, withOutcome, withWhen } from "@/features/preparation-sorties/logique/parcours/draft";
import { EMPTY_PREP, readPrep, stepSignature, type PrepPlace } from "@/features/preparation-sorties/logique/parcours/prep";
import { buildReview } from "@/features/preparation-sorties/logique/parcours/review";
import { prepStates } from "@/features/preparation-sorties/logique/parcours/states";
import { terrainTimeline } from "@/features/preparation-sorties/logique/parcours/terrain";

const place: PrepPlace = { kind: "massif", name: "Vanoise", where: "France", lat: 45.38, lng: 6.83, zoom: 10, source: "alpisafe", url: null };
const now = new Date("2026-12-20T10:00:00");
const draft = () => newDraft(place, now, "a");
const night = (planned: boolean | null) => withContent(draft(), "organisation", { prep: { night: { ...EMPTY_PREP.night, planned } } });
const filled = (planned: boolean | null) => buildReview(night(planned), now).filled.map((line) => line.text);

describe("nuit en refuge", () => {
  it("n'est pas répondue au départ, et « Non » est une réponse gardée", () => {
    expect(draft().prep!.night.planned).toBeNull();
    expect(readPrep({ night: { planned: false } })!.night.planned).toBe(false);
    expect(readPrep({ night: { planned: "non" } })!.night.planned).toBeNull();
    expect(prepStates(night(false)).organisation.state).toBe("renseignee");
    expect(filled(false)).toContain("Pas de nuit en refuge.");
    expect(filled(null)).not.toContain("Pas de nuit en refuge.");
    expect(buildReview(draft(), now).toCheck.map((line) => line.id)).not.toContain("nuit");
  });

  it("un autre refuge remet la réservation à faire ; une lettre corrigée, non", () => {
    const booked = withContent(withWhen(draft(), { date: "2026-12-26" }), "organisation", { prep: { night: { planned: true, hut: "Refuge fictif", booking: "confirmee", bookedFor: "", bookedHut: "" } } });
    const typed = withContent(booked, "organisation", { prep: { night: { ...booked.prep!.night, hut: "Refuge Fictif" } } });
    expect(typed.prep!.night.booking).toBe("confirmee");
    expect(chooseHut(booked, "Refuge fictif")).toBe(booked);
    expect(chooseHut(booked, "Cabane inventée").prep!.night).toMatchObject({ hut: "Cabane inventée", booking: "a-faire", bookedFor: "", bookedHut: "" });
  });
});

describe("reprendre une sortie", () => {
  it("remet seulement l'état : date et période restent", () => {
    const dated = withWhen(draft(), { date: "2026-12-26" });
    const back = resume(withOutcome(dated, "cancel"));
    expect([back.status, back.details.date]).toEqual(["preparation", "2026-12-26"]);
    const period = { from: "2026-12-26", to: "2026-12-28" };
    const spread = resume(withOutcome(withWhen(draft(), { period }), "cancel"));
    expect([spread.status, spread.prep!.period]).toEqual(["preparation", period]);
    expect(resume(withOutcome(dated, "no-date")).status).toBe("preparation");
  });
});

describe("retours de terrain", () => {
  it("du plus récent au plus ancien, les dates inconnues en dernier, sans les notes personnelles", () => {
    const note = (id: string, observedOn: string, kind: "terrain" | "perso" = "terrain") => ({ id, kind, text: id, observedOn, area: "", source: "", addedOn: "", signs: [] });
    expect(terrainTimeline([note("sans", ""), note("vieux", "2026-11-01"), note("perso", "2026-12-19", "perso"), note("recent", "2026-12-18")]).map((n) => n.id)).toEqual(["recent", "vieux", "sans"]);
  });
});

describe("coche d'Organisation et déclarations du matériel", () => {
  const group = withContent(draft(), "organisation", { details: { participants: ["Sam", "Alix"] } });
  const declare = (outing: typeof group, checks: typeof group.details.checks) => withContent(outing, "organisation", { details: { checks } });
  const verified = (outing: typeof group) => checkStep(outing, "organisation", 1_700_000_000_000);

  it("tombe quand une déclaration change ou s'efface", () => {
    const checked = verified(declare(group, { Sam: { dva: "declare" } }));
    expect(checked.prep!.checked.organisation).toBeDefined();
    expect(declare(checked, { Sam: { dva: "non-fait" } }).prep!.checked.organisation).toBeUndefined();
    expect(declare(checked, {}).prep!.checked.organisation).toBeUndefined();
    expect(declare(verified(group), { Sam: { dva: "declare" } }).prep!.checked.organisation).toBeUndefined();
  });

  it("ne dépend pas de l'ordre des clés", () => {
    const a = declare(group, { Sam: { dva: "declare", pelle: "non-fait" }, Alix: { sonde: "declare" } });
    const b = declare(group, { Alix: { sonde: "declare" }, Sam: { pelle: "non-fait", dva: "declare" } });
    expect(stepSignature(a, "organisation")).toBe(stepSignature(b, "organisation"));
  });

  it("garde l'empreinte d'avant pour une sortie sans déclaration", () => {
    // Valeur calculée avec le code qui précède les déclarations dans l'empreinte.
    expect(stepSignature(group, "organisation")).toBe("1ijcbbh");
  });
});
