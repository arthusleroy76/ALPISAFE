import { describe, expect, it } from "vitest";
import { readCopy } from "@/features/carnet/logique/copie";
import { agendaOf, writeGiven } from "@/features/carnet/logique/donner";
import { DEFAULT_TIMING } from "@/features/preparation-sorties/logique/sortie/schedule";
import { EMPTY_PREP } from "@/features/preparation-sorties/logique/parcours/prep";
import { parseGpx } from "@/shared/gpx/parse";
import { frDonner } from "@/shared/i18n/fr-donner";
import { PLACE, sortie } from "./sorties";

const gpx = (label: string) => `<?xml version="1.0"?>
<gpx version="1.1" creator="Montre de PRIVE-montre" xmlns="http://www.topografix.com/GPX/1/1">
<metadata><name>${label}</name><desc>PRIVE-desc</desc><author><name>PRIVE-auteur</name><email id="PRIVE-mail" domain="example.org"/></author><time>2025-06-01T06:00:00Z</time></metadata>
<wpt lat="45.01" lon="6.01"><ele>1500</ele><time>2025-06-01T07:00:00Z</time><name>Refuge</name><cmt>PRIVE-cmt</cmt></wpt>
<trk><name>Montée</name><trkseg>
<trkpt lat="45" lon="6"><ele>1000</ele><time>2025-06-01T06:00:00Z</time><extensions><hr>PRIVE-coeur</hr></extensions></trkpt>
<trkpt lat="45.02" lon="6.02"><ele>1800</ele><time>2025-06-01T08:00:00Z</time></trkpt>
</trkseg></trk></gpx>`;

const full = () => sortie("origine", {
  title: "Pointe fictive",
  date: "2027-02-14",
  status: "faite",
  done: { on: "2027-02-14", note: "PRIVE-note" },
  main: { fileName: "PRIVE-fichier.gpx", text: gpx("Aller"), demo: false },
  variant: { fileName: "PRIVE-variante.gpx", text: gpx("Variante"), prep: { checkpoints: [], tooFar: 0, turn: { checkpoint: "", limit: "" } } },
  details: { area: "Vanoise", date: "2027-02-14", days: "2", participants: ["PRIVE-Lea"], checks: { "PRIVE-Lea": { dva: true, pelle: true, sonde: true } } as never },
  checklist: [{ label: "Crampons", done: true }],
  checkpoints: [{ id: "c1", index: 1, name: "Col", origin: "ajout" }],
  planB: { checkpoint: "c1", limit: "11:30", note: "Repli par la piste" },
  prep: {
    ...EMPTY_PREP,
    place: PLACE,
    access: "Car jusqu’au pont",
    triggers: "Vent fort",
    period: null,
    step: "relire",
    visited: ["lieu", "relire"],
    weather: { read: { askedAt: 1, day: "2027-02-13", copy: null }, note: "PRIVE-meteo" },
    terrain: [{ id: "t", kind: "perso", text: "PRIVE-terrain", observedOn: "2027-02-10", area: "PRIVE-zone", source: "PRIVE-source", addedOn: "", signs: [] }],
    night: { planned: true, hut: "Refuge fictif", booking: "confirmee", bookedFor: "2027-02-14", bookedHut: "PRIVE-reservation", hutId: "r0123456789ab" },
    checked: { repli: 1_800_000_000_000 },
    checkedFor: { repli: "PRIVE-coche" },
  },
});

const now = new Date("2027-03-01T09:00:00Z");

describe("donner une préparation", () => {
  it("ne laisse partir ni prénom, ni réservation, ni coche, ni note, ni horodatage de la trace", () => {
    const { name, text } = writeGiven(full(), "neuf", now);
    expect(name).toBe("alpisafe-preparation-pointe-fictive.json");
    expect(text).not.toContain("PRIVE");
    expect(text).not.toContain("2027-02-1");
    expect(text).not.toContain("2025-06-01");
    expect(text).not.toContain("confirmee");
    expect(text).not.toContain('"done":true');
    expect(text).not.toContain('"origine"');
  });
  it("garde la préparation et la trace, et arrive sans date chez le destinataire", () => {
    const read = readCopy((writeGiven(full(), "neuf", now)).text);
    expect(read).toMatchObject({ status: "ok", given: true, unreadable: 0 });
    if (read.status !== "ok") return;
    const [outing] = read.outings;
    expect(outing).toMatchObject({
      id: "neuf", title: "Pointe fictive", status: "preparation", done: null,
      details: { date: "", days: "2", participants: [], checks: {} },
      checklist: [{ label: "Crampons", done: false }],
      planB: { note: "Repli par la piste", limit: "11:30" },
      checkpoints: [{ name: "Col", index: 1 }],
      prep: { access: "Car jusqu’au pont", triggers: "Vent fort", night: { planned: true, hut: "Refuge fictif", booking: "a-faire", hutId: "r0123456789ab" }, period: null },
    });
    const track = parseGpx(outing.main!.text);
    expect(track.segments[0].points).toEqual([{ lat: 45, lon: 6, ele: 1000, time: null }, { lat: 45.02, lon: 6.02, ele: 1800, time: null }]);
    expect(track.waypoints).toEqual([{ lat: 45.01, lon: 6.01, ele: 1500, name: "Refuge" }]);
    expect(parseGpx(outing.variant!.text).name).toBe("Pointe fictive");
  });
  it("refuse de donner une trace illisible plutôt que de la copier telle quelle", () => {
    expect(() => writeGiven({ ...full(), main: { fileName: "a.gpx", text: "PRIVE", demo: false } }, "neuf", now)).toThrow();
  });
  it("ne laisse passer aucun champ inconnu, à aucun niveau", () => {
    const origin = full();
    const spy = <T extends object>(value: T): T => ({ ...value, ajoutePlusTard: "PRIVE-inconnu" });
    const outing = spy({
      ...origin,
      main: spy(origin.main!),
      variant: spy({ ...origin.variant!, prep: spy({ ...origin.variant!.prep!, turn: spy(origin.variant!.prep!.turn) }) }),
      timing: spy({ ...origin.timing, pace: spy(origin.timing.pace) }),
      checkpoints: origin.checkpoints.map(spy),
      planB: spy(origin.planB),
      rating: spy(origin.rating),
      details: spy(origin.details),
      checklist: origin.checklist.map(spy),
      pack: [spy({ name: "Gourde", weight: spy({ grams: 100, basis: "pesé" as never }), count: 1 })],
      huts: [spy({ id: 1, name: "Refuge fictif", kind: "refuge", altitude: null, places: null, state: null, link: null, keptOn: "2027-02-12" })],
      prep: spy({ ...origin.prep!, place: spy(PLACE), night: spy(origin.prep!.night) }),
    });
    const { text } = writeGiven(outing, "neuf", now);
    expect(text).not.toContain("PRIVE");
    expect(text).not.toContain("ajoutePlusTard");
  });
  it("n'emporte pas le jour où un refuge a été noté", () => {
    const hut = { id: 1, name: "Refuge fictif", kind: "refuge", altitude: null, places: null, state: null, link: null, keptOn: "2027-02-12" };
    expect(writeGiven({ ...full(), huts: [hut] }, "neuf", now).text).not.toContain("2027-02-12");
  });
  it("remplace le nom interne de la trace et de ses segments par le titre", () => {
    const named = gpx("Sortie du 2025-06-01 avec PRIVE-ami").replace("<name>Montée</name>", "<name>PRIVE-segment</name>");
    const place = { ...PLACE, kind: "gpx" as const, source: "gpx" as const, name: "PRIVE-trace" };
    const read = readCopy(writeGiven({ ...full(), main: { fileName: "a.gpx", text: named, demo: false }, prep: { ...full().prep!, place } }, "neuf", now).text);
    if (read.status !== "ok") throw new Error(read.status);
    const [outing] = read.outings;
    const track = parseGpx(outing.main!.text);
    expect(track.name).toBe("Pointe fictive");
    expect(track.segments.map((segment) => segment.name)).toEqual([null]);
    expect(outing.prep!.place!.name).toBe("Pointe fictive");
  });
  it("rend les vitesses à la règle par défaut et garde les heures, que la phrase annonce", () => {
    const own = { flatKmH: "5", ascentMH: "900", descentMH: "1500" };
    const read = readCopy(writeGiven({ ...full(), timing: { start: "06:00", pause: "30", pace: own }, dayStarts: ["06:00"] }, "neuf", now).text);
    expect(read).toMatchObject({ outings: [{ timing: { start: "06:00", pause: "30", pace: DEFAULT_TIMING.pace }, dayStarts: ["06:00"], planB: { limit: "11:30" } }] });
    for (const word of ["heures de départ", "heure limite", "vitesses"]) expect(frDonner.holds).toContain(word);
  });
  it("laisse l'original intact", () => {
    const outing = full();
    const before = structuredClone(outing);
    writeGiven(outing, "neuf", now);
    expect(outing).toEqual(before);
  });
});

describe("événement d'agenda d'une sortie", () => {
  const today = "2027-02-01";
  const dated = sortie("a", { date: "2027-02-14", title: "Pointe fictive" });
  it("porte la date, l'heure de départ, le lieu et le lien vers la météo de la sortie", () => {
    expect(agendaOf({ ...dated, timing: { ...dated.timing, start: "07:00" } }, today, "https://a.example")).toMatchObject({
      uid: "a@alpisafe", title: "Pointe fictive", day: "2027-02-14", days: 1, start: "07:00", location: "Vanoise, France",
      url: "https://a.example/fr/preparer/meteo?sortie=a",
    });
  });
  it("prend sur plusieurs jours le départ noté pour le premier", () => {
    expect(agendaOf({ ...dated, details: { ...dated.details, days: "2" }, dayStarts: ["05:30"], timing: { ...dated.timing, start: "07:00" } }, today, "")).toMatchObject({ days: 2, start: "05:30" });
  });
  it("n'en fait pas sans date, pour une date passée, ni pour une sortie faite ou annulée", () => {
    expect(agendaOf(sortie("b"), today, "")).toBeNull();
    expect(agendaOf(dated, "2027-02-15", "")).toBeNull();
    expect(agendaOf({ ...dated, status: "annulee" }, today, "")).toBeNull();
    expect(agendaOf({ ...dated, status: "faite", done: { on: "2027-02-14", note: "" } }, today, "")).toBeNull();
  });
});
