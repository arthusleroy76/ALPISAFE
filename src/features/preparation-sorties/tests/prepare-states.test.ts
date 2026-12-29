import { describe, expect, it } from "vitest";
import { checkStep, confirmStep, markLater, newDraft, uncheckStep, visit, withContent, withForecastRead, withOutcome, withPlace, withWhen } from "@/features/preparation-sorties/logique/parcours/draft";
import type { PrepPlace } from "@/features/preparation-sorties/logique/parcours/prep";
import { nextToDo, prepStates } from "@/features/preparation-sorties/logique/parcours/states";
import type { SavedOuting } from "@/features/preparation-sorties/logique/sortie/saved";

const ecrins: PrepPlace = { kind: "massif", name: "Écrins", where: "France", lat: 44.92, lng: 6.33, zoom: 10.8, source: "alpisafe", url: null };
const vanoise: PrepPlace = { ...ecrins, name: "Vanoise", lat: 45.38, lng: 6.83 };
const draft = () => newDraft(ecrins, new Date("2026-12-23T10:00:00Z"), "s1");
const dated = () => withWhen(draft(), { date: "2027-01-02" });
const note = { id: "n", kind: "terrain" as const, text: "Neige", observedOn: "2026-12-20", area: "", source: "", addedOn: "2026-12-23", signs: [] };
const terrain = (outing: SavedOuting) => withContent(outing, "conditions", { prep: { terrain: [note] } });
const state = (outing: SavedOuting, step: keyof ReturnType<typeof prepStates>) => prepStates(outing)[step];
const at = new Date(2026, 11, 23, 14, 5).getTime();

describe("états des étapes", () => {
  it("distingue jamais, ouverte, plus tard et renseignée", () => {
    expect(state(draft(), "lieu")).toMatchObject({ state: "renseignee", word: "Renseignée" });
    expect(state(draft(), "meteo")).toMatchObject({ state: "jamais", word: "" });
    expect(state(visit(draft(), "meteo"), "meteo")).toMatchObject({ state: "ouverte", word: "À compléter" });
    expect(state(markLater(draft(), "meteo"), "meteo")).toMatchObject({ state: "plus-tard", word: "À compléter" });
    expect(state(visit(draft(), "relire"), "relire")).toMatchObject({ state: "jamais", word: "" });
  });

  it("dit que la prévision n'est pas lue quand la date est fixée, sans promettre qu'elle existe déjà", () => {
    expect(state(markLater(dated(), "meteo"), "meteo")).toMatchObject({ state: "plus-tard", detail: "Date fixée, prévision pas encore lue." });
  });

  it("met la météo lue à revoir quand la date change", () => {
    const read = withForecastRead(dated(), 1000, "2027-01-02");
    expect(state(read, "meteo").state).toBe("renseignee");
    const moved = state(withWhen(read, { date: "2027-01-09" }), "meteo");
    expect(moved).toMatchObject({ state: "a-revoir", word: "À revoir" });
    expect(moved.reasons).toEqual(["Prévision lue pour le samedi 2 janvier. Ta date est maintenant le samedi 9 janvier."]);
    expect(state(withForecastRead(withWhen(read, { date: "2027-01-09" }), 2000, "2027-01-09"), "meteo").state).toBe("renseignee");
  });

  it("met à revoir une prévision lue sans date quand une date est posée, et quand le lieu change", () => {
    const read = withForecastRead(draft(), 1000, "2026-12-24");
    expect(state(withWhen(read, { date: "2027-01-02" }), "meteo").state).toBe("a-revoir");
    expect(state(withPlace(read, vanoise), "meteo").reasons).toEqual(["Prévision lue pour Écrins. Ton lieu est maintenant Vanoise."]);
  });

  it("ne met pas à revoir une note de météo jamais suivie d'une lecture", () => {
    const noted = withContent(dated(), "meteo", { prep: { weather: { read: null, note: "Vent" } } });
    expect(state(withPlace(noted, vanoise), "meteo").state).toBe("renseignee");
  });

  it("met les conditions à revoir pour un autre lieu ou une autre date, pas pour une première date", () => {
    const first = withWhen(terrain(draft()), { date: "2027-01-02" });
    expect(state(first, "conditions").state).toBe("renseignee");
    expect(state(withWhen(first, { date: "2027-01-09" }), "conditions").reasons).toEqual(["Notes écrites pour le samedi 2 janvier. Ta date est maintenant le samedi 9 janvier."]);
    const moved = withPlace(first, vanoise);
    expect(state(moved, "conditions").reasons).toEqual(["Notes écrites pour Écrins. Ton lieu est maintenant Vanoise."]);
    expect(state(terrain(moved), "conditions").state).toBe("a-revoir");
    expect(state(confirmStep(moved, "conditions"), "conditions").state).toBe("renseignee");
  });

  it("met l'organisation à revoir pour une réservation d'une autre date, ou un accès d'un autre lieu", () => {
    const booked = withContent(dated(), "organisation", { prep: { night: { planned: true, hut: "", booking: "confirmee", bookedFor: "", bookedHut: "" } } });
    expect(state(withWhen(booked, { date: "2027-01-09" }), "organisation").reasons).toEqual(["Réservation notée pour le samedi 2 janvier. Ta date est maintenant le samedi 9 janvier."]);
    expect(state(withOutcome(booked, "no-date"), "organisation").reasons).toEqual(["Réservation notée pour le samedi 2 janvier. Ta date n’est plus fixée."]);
    expect(state(withPlace(booked, vanoise), "organisation").state).toBe("renseignee");
    const access = withContent(dated(), "organisation", { prep: { access: "Car" } });
    expect(state(withPlace(access, vanoise), "organisation").reasons).toEqual(["Accès et refuge notés pour Écrins. Ton lieu est maintenant Vanoise."]);
    expect(state(confirmStep(withPlace(access, vanoise), "organisation"), "organisation").state).toBe("renseignee");
  });

  it("ne met pas le groupe à revoir quand le lieu change", () => {
    const group = withContent(dated(), "organisation", { details: { participants: ["Sam"] }, timing: { start: "07:00" } });
    expect(state(withPlace(group, vanoise), "organisation").state).toBe("renseignee");
  });

  it("tient un refuge complet pour une étape à compléter, puis à revoir si le lieu change", () => {
    const full = withContent(dated(), "organisation", { prep: { access: "Car", night: { planned: true, hut: "Refuge fictif", booking: "complet", bookedFor: "", bookedHut: "" } } });
    expect(state(full, "organisation")).toMatchObject({ state: "ouverte", word: "À compléter", detail: "Refuge fictif : complet pour le samedi 2 janvier." });
    expect(state(checkStep(full, "organisation", at), "organisation").state).toBe("ouverte");
    expect(state(withPlace(full, vanoise), "organisation").state).toBe("a-revoir");
  });

  it("met le repli à revoir pour un autre lieu seulement, même écrit depuis la carte", () => {
    const fromMap = { ...dated(), planB: { checkpoint: "", limit: "", note: "Repli" } };
    expect(state(withWhen(fromMap, { date: "2027-01-09" }), "repli").state).toBe("renseignee");
    expect(state(withPlace(fromMap, vanoise), "repli").reasons).toEqual(["Repli écrit pour Écrins. Ton lieu est maintenant Vanoise."]);
  });

  it("propose la première étape à faire, hors relire", () => {
    expect(nextToDo(prepStates(draft()))).toBe("meteo");
    let all = withForecastRead(dated(), 1000, "2027-01-02");
    all = terrain(all);
    all = withContent(all, "organisation", { prep: { access: "Car" } });
    all = withContent(all, "repli", { prep: { triggers: "Vent" } });
    expect(nextToDo(prepStates(all))).toBeNull();
    expect(nextToDo(prepStates(checkStep(all, "repli", at)))).toBeNull();
    expect(nextToDo(prepStates(withWhen(all, { date: "2027-01-09" })))).toBe("meteo");
  });
});

describe("coche de la personne", () => {
  const written = () => withContent(dated(), "repli", { prep: { triggers: "Vent" } });
  const checked = () => checkStep(written(), "repli", at);

  it("dit par qui et quand", () => {
    expect(state(written(), "repli").state).toBe("renseignee");
    expect(state(checked(), "repli")).toMatchObject({ state: "verifiee", word: "Vérifié par toi le 23/12", detail: "Vérifié par toi le 23 décembre à 14\u00a0h\u00a005." });
    expect(state(uncheckStep(checked(), "repli"), "repli").state).toBe("renseignee");
  });

  it("ne se pose ni sur une étape vide, ni sur le lieu, la météo ou relire", () => {
    const bare = draft();
    for (const step of ["repli", "conditions", "organisation", "lieu", "meteo", "relire"] as const) expect(checkStep(bare, step, at)).toBe(bare);
    const read = withForecastRead(written(), 1000, "2027-01-02");
    expect(checkStep(read, "meteo", at)).toBe(read);
  });

  it("tombe quand le contenu, le lieu ou la date changent, et ne revient pas", () => {
    const edited = withContent(checked(), "repli", { prep: { triggers: "Neige" } });
    expect(state(edited, "repli").state).toBe("renseignee");
    expect(state(withContent(edited, "repli", { prep: { triggers: "Vent" } }), "repli").state).toBe("renseignee");
    expect(state(withPlace(checked(), vanoise), "repli").state).toBe("a-revoir");
    expect(state(withWhen(withWhen(checked(), { date: "2027-01-09" }), { date: "2027-01-02" }), "repli").state).toBe("renseignee");
  });

  it("tombe aussi quand le texte est changé depuis la carte", () => {
    const fromMap = { ...checked(), planB: { checkpoint: "", limit: "11:00", note: "" } };
    expect(state(fromMap, "repli").state).toBe("renseignee");
  });

  it("reste quand une autre étape change", () => {
    expect(state(terrain(checked()), "repli").state).toBe("verifiee");
  });
});

describe("demande notée sans date", () => {
  it("est à revoir dès qu'une date est fixée", () => {
    const asked = withContent(draft(), "organisation", { prep: { night: { planned: true, hut: "Refuge fictif", booking: "demandee", bookedFor: "", bookedHut: "" } } });
    expect(state(asked, "organisation").state).toBe("renseignee");
    const dated = withWhen(asked, { date: "2027-01-02" });
    expect(state(dated, "organisation").reasons).toEqual(["Demande notée avant de fixer la date."]);
    expect(state(confirmStep(dated, "organisation"), "organisation").state).toBe("renseignee");
  });
});

describe("sortie faite", () => {
  const done = (outing: SavedOuting): SavedOuting => ({ ...outing, status: "faite", done: { on: "2027-01-02", note: "" } });

  it("ne demande plus rien : une étape vide est « Non noté », une étape écrite reste renseignée", () => {
    const outing = done(markLater(visit(draft(), "conditions"), "meteo"));
    for (const step of ["meteo", "conditions", "organisation", "repli"] as const) expect(state(outing, step)).toMatchObject({ state: "jamais", word: "Non noté", detail: "" });
    expect(state(outing, "lieu")).toMatchObject({ state: "renseignee", word: "Renseignée" });
    expect(state(outing, "relire")).toMatchObject({ state: "jamais", word: "", detail: "Ce qui est noté." });
  });

  it("donne le jour fait quand la sortie n'a jamais eu de date", () => {
    expect(state(done(draft()), "lieu").detail).toMatch(/ · Samedi 2 janvier$/);
  });

  it("n'écrit ni « À revoir » ni « À compléter », les raisons restent", () => {
    const moved = state(done(withWhen(withForecastRead(dated(), 1000, "2027-01-02"), { date: "2027-01-09" })), "meteo");
    expect(moved).toMatchObject({ state: "renseignee", word: "Renseignée" });
    expect(moved.reasons).toHaveLength(1);
    const full = withContent(dated(), "organisation", { prep: { night: { planned: true, hut: "Refuge fictif", booking: "complet", bookedFor: "", bookedHut: "" } } });
    expect(state(done(full), "organisation").state).toBe("renseignee");
    expect(state(done(checkStep(withContent(dated(), "repli", { prep: { triggers: "Vent" } }), "repli", at)), "repli").state).toBe("verifiee");
  });
});
