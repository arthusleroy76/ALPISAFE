import { describe, expect, it } from "vitest";
import { readSavedOuting } from "@/features/preparation-sorties/logique/sortie/saved";
import { confirmStep, markLater, newDraft, openInPrep, visit, withContent, restoreNote, settleHut, withForecastRead, withOutcome, withPlace, withWhen } from "@/features/preparation-sorties/logique/parcours/draft";
import { prepStates } from "@/features/preparation-sorties/logique/parcours/states";
import { basisOf, type PrepPlace } from "@/features/preparation-sorties/logique/parcours/prep";

const ecrins: PrepPlace = { kind: "massif", name: "Écrins", where: "France", lat: 44.92, lng: 6.33, zoom: 10.8, source: "alpisafe", url: null };
const vanoise: PrepPlace = { ...ecrins, name: "Vanoise", lat: 45.38, lng: 6.83 };
const draft = () => newDraft(ecrins, new Date("2026-12-23T10:00:00Z"), "s1");
const gpx = `<?xml version="1.0"?><gpx version="1.1" creator="test" xmlns="http://www.topografix.com/GPX/1/1"><trk><trkseg><trkpt lat="45.1" lon="6.2"/><trkpt lat="45.2" lon="6.3"/></trkseg></trk></gpx>`;

describe("brouillon", () => {
  it("naît avec le lieu, sans trace, et se relit", () => {
    const outing = draft();
    expect(outing.main).toBeNull();
    expect(outing.title).toBe("Écrins");
    expect(outing.details.area).toBe("Écrins");
    expect(outing.savedAt).toBe("2026-12-23T10:00:00.000Z");
    expect(readSavedOuting(JSON.parse(JSON.stringify(outing)))).toEqual(outing);
  });
});

describe("sortie d'avant ouverte dans le parcours", () => {
  const rest = draft();
  const older = { ...rest, prep: null, title: "Boucle fictive", details: { ...rest.details, area: "" }, main: { fileName: "f.gpx", text: gpx, demo: false } };

  it("prend le départ de sa trace comme lieu", () => {
    expect(openInPrep(older).prep?.place).toMatchObject({ kind: "gpx", source: "gpx", name: "Boucle fictive", lat: 45.1, lng: 6.2 });
    expect(openInPrep({ ...older, details: { ...older.details, area: "Vanoise" } }).prep?.place?.name).toBe("Vanoise");
  });

  it("laisse le lieu vide si la trace ne se lit pas, et ne touche pas une sortie déjà ouverte", () => {
    expect(openInPrep({ ...older, main: { ...older.main, text: "x" } }).prep?.place).toBeNull();
    const outing = draft();
    expect(openInPrep(outing)).toBe(outing);
  });
});

describe("changer de lieu ou de date", () => {
  it("fait suivre le titre et le secteur qui portaient l'ancien nom", () => {
    const moved = withPlace(draft(), vanoise);
    expect([moved.title, moved.details.area]).toEqual(["Vanoise", "Vanoise"]);
    const named = withPlace({ ...draft(), title: "Ma course", details: { ...draft().details, area: "Vallon" } }, vanoise);
    expect([named.title, named.details.area]).toEqual(["Ma course", "Vallon"]);
    const empty = withPlace({ ...draft(), title: "", details: { ...draft().details, area: "" } }, vanoise);
    expect([empty.title, empty.details.area]).toEqual(["Vanoise", "Vanoise"]);
  });

  it("pose une date ou une période, jamais les deux", () => {
    const dated = withWhen(draft(), { date: "2027-01-02" });
    expect(dated.details.date).toBe("2027-01-02");
    const spread = withWhen(dated, { period: { from: "2027-01-02", to: "2027-01-05" } });
    expect(spread.details.date).toBe("");
    expect(spread.prep?.period).toEqual({ from: "2027-01-02", to: "2027-01-05" });
    expect(withWhen(spread, { date: "2027-01-03" }).prep?.period).toBeNull();
    const none = withWhen(spread, null);
    expect([none.details.date, none.prep?.period]).toEqual(["", null]);
    expect(withWhen(dated, { date: "2027-02-31" }).details.date).toBe("");
  });

  it("ne vide rien quand le lieu change", () => {
    let full = withWhen(draft(), { date: "2027-01-02" });
    full = withContent(full, "organisation", { prep: { access: "Car", night: { planned: true, hut: "Refuge fictif", booking: "complet", bookedFor: "", bookedHut: "" } }, details: { participants: ["Sam"] }, timing: { start: "07:00" } });
    full = withContent(full, "repli", { prep: { triggers: "Vent" } });
    const moved = withPlace(full, vanoise);
    expect([moved.details.date, moved.details.participants, moved.timing.start, moved.prep?.access, moved.prep?.night.hut, moved.prep?.triggers])
      .toEqual(["2027-01-02", ["Sam"], "07:00", "Car", "Refuge fictif", "Vent"]);
  });
});

describe("contenu d'une étape", () => {
  it("pose la base au premier contenu seulement, et la retire quand l'étape est vidée", () => {
    const noted = withContent(draft(), "repli", { prep: { triggers: "Vent" } });
    expect(noted.prep?.basis.repli).toEqual({ ...basisOf(draft()), days: "1" });
    const moved = withContent(withPlace(noted, vanoise), "repli", { planB: { note: "Demi-tour au col" } });
    expect(moved.prep?.basis.repli?.placeName).toBe("Écrins");
    expect(moved.planB.note).toBe("Demi-tour au col");
    const emptied = withContent(moved, "repli", { prep: { triggers: "" }, planB: { note: "" } });
    expect(emptied.prep?.basis.repli).toBeUndefined();
  });

  it("retire l'étape de « plus tard » quand elle est remplie", () => {
    const later = markLater(draft(), "conditions");
    expect(later.prep?.later).toEqual(["conditions"]);
    const filled = withContent(later, "conditions", { prep: { terrain: [{ id: "n", kind: "perso", text: "x", observedOn: "", area: "", source: "", addedOn: "2026-12-23", signs: [] }] } });
    expect(filled.prep?.later).toEqual([]);
  });

  it("note pour quelle date vaut une réservation", () => {
    const dated = withWhen(draft(), { date: "2027-01-02" });
    const night = { planned: true, hut: "Refuge fictif", booking: "a-faire" as const, bookedFor: "", bookedHut: "" };
    const asked = withContent(dated, "organisation", { prep: { night: { ...night, booking: "demandee" } } });
    expect(asked.prep?.night.bookedFor).toBe("2027-01-02");
    const later = withContent(withWhen(asked, { date: "2027-01-09" }), "organisation", { prep: { access: "Car" } });
    expect(later.prep?.night.bookedFor).toBe("2027-01-02");
    expect(confirmStep(later, "organisation").prep?.night.bookedFor).toBe("2027-01-09");
    expect(withContent(asked, "organisation", { prep: { night } }).prep?.night.bookedFor).toBe("");
  });

  it("garde le reste de la sortie", () => {
    const noted = withContent(draft(), "organisation", { details: { participants: ["Sam"] }, timing: { start: "07:00" } });
    expect(noted.details).toMatchObject({ area: "Écrins", participants: ["Sam"] });
    expect(noted.timing.start).toBe("07:00");
  });
});

describe("lecture, visite, plus tard", () => {
  it("garde l'heure et le jour lus", () => {
    const read = withForecastRead(markLater(draft(), "meteo"), 1000, "2027-01-02");
    expect(read.prep?.weather).toEqual({ read: { askedAt: 1000, day: "2027-01-02", copy: null }, note: "" });
    expect(read.prep?.basis.meteo).toEqual(basisOf(read));
    expect(read.prep?.later).toEqual([]);
  });

  it("note la page ouverte, sans rien changer si elle l'était déjà", () => {
    const seen = visit(draft(), "meteo");
    expect(seen.prep?.step).toBe("meteo");
    expect(seen.prep?.visited).toEqual(["lieu", "meteo"]);
    expect(visit(seen, "meteo")).toBe(seen);
  });
});

describe("reporter et annuler", () => {
  const dated = () => withWhen(draft(), { date: "2027-01-02" });

  it("reporter vide la date ou la période, annuler garde tout", () => {
    const reported = withOutcome(dated(), "no-date");
    expect([reported.status, reported.details.date, reported.prep?.period]).toEqual(["reportee", "", null]);
    const period = withOutcome(withWhen(draft(), { period: { from: "2027-01-02", to: "2027-01-05" } }), "no-date");
    expect(period.prep?.period).toBeNull();
    const cancelled = withOutcome(dated(), "cancel");
    expect([cancelled.status, cancelled.details.date]).toEqual(["annulee", "2027-01-02"]);
  });

  it("une nouvelle date remet une sortie reportée en préparation, pas une sortie annulée", () => {
    expect(withWhen(withOutcome(dated(), "no-date"), { date: "2027-01-09" }).status).toBe("preparation");
    expect(withOutcome(dated(), "new-date", "2027-01-09")).toMatchObject({ status: "preparation", details: { date: "2027-01-09" } });
    const cancelled = withWhen(withOutcome(dated(), "cancel"), { date: "2027-01-09" });
    expect([cancelled.status, cancelled.details.date]).toEqual(["annulee", "2027-01-09"]);
  });
});

describe("demande de refuge et nom écrit à la main", () => {
  const night = { planned: true, hut: "Refuge de la Lune", booking: "a-faire" as const, bookedFor: "", bookedHut: "" };
  const booked = () => {
    const dated = withContent(withWhen(draft(), { date: "2027-01-02" }), "organisation", { prep: { night } });
    return withContent(dated, "organisation", { prep: { night: { ...dated.prep!.night, booking: "confirmee" } } });
  };
  const typed = (outing: ReturnType<typeof draft>, hut: string) => settleHut(withContent(outing, "organisation", { prep: { night: { ...outing.prep!.night, hut } } }));

  it("repasse à « À faire » pour un autre refuge", () => {
    expect(typed(booked(), "Chalet du Soleil").prep!.night).toMatchObject({ booking: "a-faire", bookedFor: "", bookedHut: "" });
    expect(typed(booked(), "Refuge du Pic").prep!.night.booking).toBe("a-faire");
  });

  it("garde la demande pour une petite correction, sans compter casse, accents et espaces", () => {
    for (const name of ["refuge de la lune", "Réfuge  de la Lune ", "Refuge de la Lunne", "Refuge de la Lu"]) {
      expect(typed(booked(), name).prep!.night.booking, name).toBe("confirmee");
    }
    expect(typed(typed(booked(), "Refuge de la Lunes"), "Refuge de la Lunettes").prep!.night.booking).toBe("a-faire");
  });

  it("ne prend pas un numéro ou une lettre seule pour une faute de frappe", () => {
    for (const [before, after] of [["Cabane 1", "Cabane 2"], ["Refuge A", "Refuge B"], ["Bivouac 12", "Bivouac 1"]]) {
      const outing = withContent(draft(), "organisation", { prep: { night: { ...draft().prep!.night, planned: true, hut: before } } });
      const confirmed = withContent(outing, "organisation", { prep: { night: { ...outing.prep!.night, booking: "confirmee" } } });
      expect(typed(confirmed, after).prep!.night.booking, after).toBe("a-faire");
    }
  });

  it("adopte le premier nom écrit après une demande notée sans nom, et attend un nom quand le champ est vide", () => {
    const nameless = withContent(draft(), "organisation", { prep: { night: { ...night, hut: "", booking: "demandee" } } });
    expect(typed(nameless, "Refuge de la Lune").prep!.night).toMatchObject({ booking: "demandee", bookedHut: "Refuge de la Lune" });
    expect(typed(booked(), "").prep!.night.booking).toBe("confirmee");
  });
});

describe("prévision et note rattachées au bon jour", () => {
  it("porte le jour réellement lu quand la date a changé pendant la lecture", () => {
    const read = withForecastRead(withWhen(draft(), { date: "2027-02-20" }), 1000, "2027-01-02");
    expect(read.prep!.basis.meteo?.when).toBe("2027-01-02");
    expect(prepStates(read).meteo.state).toBe("a-revoir");
  });

  it("remet une note supprimée à sa place, telle quelle, et ce qui était à revoir le reste", () => {
    const note = { id: "n1", kind: "perso" as const, text: "Vent au col", observedOn: "", area: "", source: "", addedOn: "2026-12-23T10:00:00.000Z", signs: [] };
    const moved = withPlace(withContent(draft(), "conditions", { prep: { terrain: [note] } }), vanoise);
    const gone = withContent(moved, "conditions", { prep: { terrain: [] } });
    const back = restoreNote(gone, note, 0, moved.prep!.basis.conditions);
    expect(back.prep!.terrain).toEqual([note]);
    expect(prepStates(back).conditions.state).toBe("a-revoir");
  });
});
