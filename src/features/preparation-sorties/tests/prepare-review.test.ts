import { describe, expect, it } from "vitest";
import { checkStep, newDraft, withContent, withForecastRead, withOutcome, withPlace, withWhen } from "@/features/preparation-sorties/logique/parcours/draft";
import type { PrepPlace, WeatherCopy } from "@/features/preparation-sorties/logique/parcours/prep";
import { buildReview, observedAge, type Review } from "@/features/preparation-sorties/logique/parcours/review";

const place: PrepPlace = { kind: "massif", name: "Écrins", where: "France", lat: 44.92, lng: 6.33, zoom: 10.8, source: "alpisafe", url: null };
const now = new Date(2026, 11, 23, 15, 0);
const read = new Date(2026, 11, 23, 14, 5).getTime();
const draft = () => newDraft(place, now, "s1");
const ids = (review: Review, part: "toCheck" | "notAssessed" | "filled") => review[part].map((line) => line.id);
const copy: WeatherCopy = { runAt: null, elevation: 2400, timezone: "Europe/Paris", slots: [] };
const note = (id: string, observedOn: string) => ({ id, kind: "terrain" as const, text: "Neige dure", observedOn, area: "Col", source: "Ami", addedOn: "2026-12-23", signs: [] });
const night = (booking: "a-faire" | "complet") => ({ planned: true, hut: "Refuge fictif", booking, bookedFor: "", bookedHut: "" });

describe("relire la préparation", () => {
  it("dit une sortie faite, sans mettre sa date passée « à vérifier »", () => {
    const outing = { ...withWhen(draft(), { date: "2026-12-01" }), status: "faite" as const, done: { on: "2026-12-01", note: "" } };
    const review = buildReview(outing, now);
    expect(review.filled.find((line) => line.id === "etat")?.text).toBe("Sortie faite. Tout ce qui est noté reste là.");
    expect(ids(review, "toCheck")).not.toContain("date");
  });

  it("liste ce qui manque à un brouillon vide", () => {
    const review = buildReview(draft(), now);
    expect(ids(review, "toCheck")).toEqual(["date", "meteo", "terrain", "depart", "repli"]);
    expect(review.toCheck.every((line) => line.action === "Compléter")).toBe(true);
    expect(ids(review, "notAssessed")).toEqual(["avalanche", "terrain-reel", "sans-retour", "sans-trace", "materiel-reel"]);
    expect(ids(review, "filled")).toEqual(["lieu"]);
    expect(review.forecast).toBeNull();
  });

  it("dit qu'aucun retour n'est noté pour ce lieu, et la limite de cette absence", () => {
    const review = buildReview(draft(), now);
    expect(review.toCheck.find((l) => l.id === "terrain")?.text).toBe("Aucun retour de terrain noté pour Écrins.");
    expect(review.notAssessed.find((l) => l.id === "sans-retour")?.text).toBe("L’absence de retour ne dit rien de l’état du terrain.");
  });

  it("écrit l'âge du retour le plus récent, sans juger", () => {
    const review = buildReview(withContent(draft(), "conditions", { prep: { terrain: [note("a", "2026-11-23"), note("b", "2026-12-11")] } }), now);
    expect(review.filled.find((l) => l.id === "dernier-retour")?.text).toBe("Retour le plus récent : observé il y a 12 jours (vendredi 11 décembre).");
    expect(ids(review, "toCheck")).not.toContain("terrain");
    expect(ids(review, "notAssessed")).not.toContain("sans-retour");
  });

  it("rend des listes vides sans lieu ni trace", () => {
    expect(buildReview({ ...draft(), prep: null }, now)).toEqual({ toCheck: [], notAssessed: [], filled: [], notes: [], bulletins: { shown: [], elsewhere: false }, forecast: null, dangers: [], top: null });
  });

  it("garde une prévision lue parmi les choses à vérifier, avec sa copie datée", () => {
    const outing = withForecastRead(withWhen(draft(), { date: "2026-12-26" }), read, "2026-12-26", copy);
    const review = buildReview(outing, now);
    expect(review.toCheck.find((l) => l.id === "meteo")).toMatchObject({ text: "Prévision lue le 23 décembre à 14\u00a0h\u00a005. À relire avant de partir.", action: "Revoir" });
    expect(review.forecast).toEqual({ text: "Copie de la prévision lue le 23 décembre à 14\u00a0h\u00a005.", day: "2026-12-26", copy });
  });

  it("ne rend pas la copie d'un autre lieu ou d'une autre date : seule la raison reste", () => {
    const outing = withForecastRead(withWhen(draft(), { date: "2026-12-26" }), read, "2026-12-26", copy);
    const moved = buildReview(withWhen(outing, { date: "2026-12-27" }), now);
    expect(moved.forecast).toBeNull();
    expect(moved.toCheck.filter((l) => l.id.startsWith("meteo")).map((l) => l.text)).toEqual(["Prévision lue pour le samedi 26 décembre. Ta date est maintenant le dimanche 27 décembre."]);
    expect(buildReview(withPlace(outing, { ...place, lat: 45 }), now).forecast).toBeNull();
  });

  it("ne rend pas la copie quand on ne sait plus pour quel lieu elle a été lue", () => {
    const outing = withForecastRead(draft(), read, "2026-12-26", copy);
    expect(buildReview({ ...outing, prep: { ...outing.prep!, basis: {} } }, now).forecast).toBeNull();
  });

  it("dit la prévision hors de portée et la date passée", () => {
    const far = buildReview(withWhen(draft(), { date: "2027-01-09" }), now).notAssessed.find((l) => l.id === "portee")!;
    expect(far.text).toContain("dimanche 3 janvier");
    const past = buildReview(withWhen(draft(), { date: "2026-12-01" }), now);
    expect(past.toCheck.find((l) => l.id === "date")).toMatchObject({ action: "Modifier" });
    expect(ids(past, "notAssessed")).toContain("portee");
  });

  it("met un refuge complet parmi les choses à vérifier", () => {
    const outing = withContent(withWhen(draft(), { date: "2026-12-26" }), "organisation", { prep: { night: night("complet") } });
    expect(buildReview(outing, now).toCheck.find((l) => l.id === "nuit")?.text).toBe("Refuge fictif : complet pour le samedi 26 décembre.");
  });

  it("sépare la réservation à vérifier de ce qui est noté", () => {
    let outing = withWhen(draft(), { date: "2026-12-26" });
    outing = withContent(outing, "organisation", { prep: { night: night("a-faire"), access: "Car" }, details: { participants: ["Sam"] }, timing: { start: "07:00" } });
    outing = withContent(outing, "conditions", { prep: { terrain: [note("n1", "2026-12-11")] } });
    outing = withContent(outing, "repli", { prep: { triggers: "Vent" }, planB: { note: "Report", limit: "11:00" } });
    const review = buildReview(checkStep(outing, "repli", read), now);
    expect(review.toCheck.find((l) => l.id === "nuit")).toMatchObject({ text: expect.stringContaining("Refuge fictif"), action: "Compléter" });
    expect(ids(review, "toCheck")).toEqual(["meteo", "nuit"]);
    expect(review.notes).toMatchObject([{ id: "note-n1", text: "Neige dure", detail: "Observé il y a 12 jours (vendredi 11 décembre) · Lieu : Col · Source : Ami" }]);
    expect(ids(review, "filled")).toEqual(["lieu", "date", "dernier-retour", "groupe", "acces", "depart", "triggers", "plan-b", "limite", "coche-repli"]);
    expect(review.filled.at(-1)?.text).toBe("Vérifié par toi le 23 décembre à 14\u00a0h\u00a005.");
  });

  it("dit qu'une sortie est reportée ou annulée, sans rien retirer", () => {
    const dated = withWhen(draft(), { date: "2026-12-26" });
    expect(buildReview(withOutcome(dated, "no-date"), now).toCheck.find((l) => l.id === "date")?.text).toBe("Sortie reportée : aucune nouvelle date.");
    const cancelled = buildReview(withOutcome(dated, "cancel"), now);
    expect(cancelled.filled[0]).toMatchObject({ id: "etat", text: "Sortie annulée. Tout ce qui est noté reste là." });
    expect(ids(cancelled, "filled")).toContain("date");
  });

  it("n'écrit jamais sûr, prêt ni complet à propos de la préparation", () => {
    const review = buildReview(withWhen(draft(), { date: "2027-01-09" }), now);
    for (const line of [...review.toCheck, ...review.notAssessed, ...review.filled]) expect(`${line.title} ${line.text}`).not.toMatch(/(^|[^\p{L}])(sûre?|prête?|complète?)(?![\p{L}])/iu);
  });

  it("écrit l'âge sans juger", () => {
    expect(observedAge("2026-12-23", now)).toBe("Observé aujourd’hui");
    expect(observedAge("2026-12-22", now)).toBe("Observé hier");
    expect(observedAge("", now)).toBe("Date d’observation non notée");
  });

  const done = (outing = draft()) => ({ ...outing, status: "faite" as const, done: { on: "2026-12-01", note: "" } });
  const text = (review: Review, id: string) => review.filled.find((line) => line.id === id)?.text;

  it("ne laisse rien « à vérifier » sur une sortie faite, et dit d'une ligne ce qui n'est pas noté", () => {
    const review = buildReview(done(), now);
    expect(review.toCheck).toEqual([]);
    expect(text(review, "date")).toBe("Mardi 1er décembre");
    expect(review.filled.at(-1)).toEqual({ id: "non-note", step: "relire", title: "Non noté", text: "Prévision, retour de terrain, heure de départ, repli.", action: null });
    expect(review.notAssessed.find((l) => l.id === "avalanche")?.text).toBe("AlpiSafe ne l’évalue pas.");
  });

  it("n'écrit pas « Non noté » quand rien ne manque, ni deux lignes pour une prévision copiée", () => {
    let outing = withForecastRead(withWhen(draft(), { date: "2026-12-26" }), read, "2026-12-26", copy);
    outing = withContent(outing, "organisation", { timing: { start: "07:00" } });
    outing = withContent(outing, "conditions", { prep: { terrain: [note("n1", "2026-12-11")] } });
    outing = withContent(outing, "repli", { prep: { triggers: "Vent" } });
    const review = buildReview(done(checkStep(outing, "repli", read)), now);
    expect(review.forecast).not.toBeNull();
    expect(ids(review, "filled")).not.toContain("meteo");
    expect(ids(review, "filled")).not.toContain("non-note");
    expect(review.filled.find((l) => l.id === "coche-repli")?.action).toBeNull();
    const bare = buildReview(done({ ...outing, prep: { ...outing.prep!, basis: {} } }), now);
    expect(text(bare, "meteo")).toBe("Prévision lue le 23 décembre à 14\u00a0h\u00a005.");
  });

  it("garde lisibles, sans action, les limites de ce qui est noté sur une sortie faite", () => {
    const outing = withForecastRead(withWhen(draft(), { date: "2026-12-26" }), read, "2026-12-26", copy);
    const review = buildReview(done(withWhen(outing, { date: "2026-12-27" })), now);
    expect(review.filled.find((l) => l.id === "meteo")).toMatchObject({ title: "Météo", action: null, text: "Prévision lue pour le samedi 26 décembre. Ta date est maintenant le dimanche 27 décembre." });
    expect(review.filled.find((l) => l.id === "non-note")?.text).toBe("Retour de terrain, heure de départ, repli.");
  });

  it("dit la nuit en refuge d'une sortie faite sans rien demander", () => {
    const night_ = (booking: "a-faire" | "demandee" | "complet") => buildReview(done(withContent(withWhen(draft(), { date: "2026-12-01" }), "organisation", { prep: { night: { ...night("a-faire"), booking } } })), now);
    expect(text(night_("complet"), "nuit")).toBe("Refuge fictif : complet pour le mardi 1er décembre.");
    expect(text(night_("demandee"), "nuit")).toBe("Refuge fictif : réservation demandée, confirmation non notée.");
    expect(text(night_("a-faire"), "nuit")).toBe("Refuge fictif : réservation non notée.");
  });

  it("ne renvoie pas vers la prévision d'une sortie faite à venir", () => {
    expect(ids(buildReview(done(withWhen(draft(), { date: "2027-01-09" })), now), "notAssessed")).not.toContain("portee");
  });

  it("garde « à vérifier » sur une sortie annulée ou reportée", () => {
    const dated = withWhen(draft(), { date: "2026-12-26" });
    expect(ids(buildReview(withOutcome(dated, "cancel"), now), "toCheck")).toEqual(["meteo", "terrain", "depart", "repli"]);
    expect(ids(buildReview(withOutcome(dated, "no-date"), now), "toCheck")).toEqual(["date", "meteo", "terrain", "depart", "repli"]);
  });
});
