import { describe, expect, it } from "vitest";
import { writeGiven } from "@/features/carnet/logique/donner";
import { startAgain } from "@/features/carnet/logique/repartir";
import { newDraft, withContent } from "@/features/preparation-sorties/logique/parcours/draft";
import type { PrepPlace } from "@/features/preparation-sorties/logique/parcours/prep";
import { buildReview } from "@/features/preparation-sorties/logique/parcours/review";
import { trackKey } from "@/features/preparation-sorties/logique/parcours/terrain";
import { addItem, applyModel, ITEM_MAX, keepHolders, makeModel, readItems, setHolder, toggleItem, type Item } from "@/features/preparation-sorties/logique/sortie/checklist";
import { kitReview } from "@/features/preparation-sorties/logique/groupe/gaps";
import { mergeOutings } from "@/features/preparation-sorties/logique/sortie/merge";
import { ageText, keepGear, parseGear, setGearDates } from "@/features/preparation-sorties/logique/sortie/pack";
import { reminderLines, reminderNotes, REMINDER_ACTIVITIES, REMINDER_SEASONS } from "@/features/preparation-sorties/logique/sortie/reminder";
import { readSavedOuting, type SavedOuting } from "@/features/preparation-sorties/logique/sortie/saved";
import { sheetFromSaved } from "@/features/preparation-sorties/logique/sortie/sheet-from-saved";
import { frAtelier } from "@/shared/i18n/fr-atelier";
import { frPorteurs } from "@/shared/i18n/fr-porteurs";
import { frRappel } from "@/shared/i18n/fr-rappel";

const place: PrepPlace = { kind: "gpx", name: "Trace fictive", where: "", lat: 45.9, lng: 6.9, zoom: 12, source: "gpx", url: null };
const now = new Date(2026, 11, 29, 15, 0);
const NAMES = ["Alex", "Camille", "Sacha"];
const gpx = '<gpx version="1.1" creator="fictif" xmlns="http://www.topografix.com/GPX/1/1"><trk><trkseg><trkpt lat="45.9" lon="6.9"><ele>1000</ele></trkpt><trkpt lat="45.91" lon="6.9"><ele>2400</ele></trkpt></trkseg></trk></gpx>';
const draft = (patch: Partial<SavedOuting> = {}): SavedOuting => {
  const base = newDraft(place, now, "s1");
  return { ...base, main: { fileName: "f.gpx", text: gpx, demo: false }, details: { ...base.details, participants: NAMES }, checklist: [{ label: "Corde", done: false }, { label: "Réchaud", done: true }], ...patch };
};
const held = (holders: string[]) => draft({ checklist: [{ label: "Corde", done: false, holders }] });
const sheetOf = (outing: SavedOuting, includeNames: boolean) => {
  const read = sheetFromSaved(outing, { includeNames });
  if (read.status !== "ok") throw new Error("trace illisible");
  return read.html;
};
const holdersOf = (outing: SavedOuting, at = 0) => outing.checklist[at]?.holders;

describe("qui porte quoi", () => {
  it("note et retire un porteur, dans l’ordre du groupe, sans clé vide", () => {
    let items = setHolder(draft().checklist, "Corde", "Sacha", true, NAMES);
    items = setHolder(items, "Corde", "Alex", true, NAMES);
    expect(items[0].holders).toEqual(["Alex", "Sacha"]);
    expect(items[1]).not.toHaveProperty("holders");
    items = setHolder(setHolder(items, "Corde", "Alex", false, NAMES), "Corde", "Sacha", false, NAMES);
    expect(items[0]).not.toHaveProperty("holders");
  });

  it("se relit avec défiance, et les anciennes sorties restent telles quelles", () => {
    expect(readItems([{ label: "Corde", done: true }])).toEqual([{ label: "Corde", done: true }]);
    expect(readItems([{ label: "Corde", holders: "Alex" }])).toEqual([{ label: "Corde", done: false }]);
    expect(readItems([{ label: "Corde", holders: [3, "", "Alex", "Alex"] }])).toEqual([{ label: "Corde", done: false, holders: ["Alex"] }]);
    expect(holdersOf(readSavedOuting(held(["Alex", "Inconnu"]))!)).toEqual(["Alex"]);
    expect(readSavedOuting(draft())!.checklist).toEqual(draft().checklist);
  });

  it("garde les porteurs quand on coche", () => {
    expect(toggleItem(held(["Alex"]).checklist, "Corde")[0]).toEqual({ label: "Corde", done: true, holders: ["Alex"] });
  });

  it("enlève un prénom retiré de toutes les lignes, avec ou sans préparation", () => {
    const removed = withContent(held(["Alex", "Camille"]), "organisation", { details: { participants: ["Camille", "Sacha"] } });
    expect(holdersOf(removed)).toEqual(["Camille"]);
    const old = { ...held(["Alex"]), prep: null, details: { ...held([]).details, participants: [] } };
    expect(holdersOf(readSavedOuting(old)!)).toBeUndefined();
    const same: Item[] = held(["Alex"]).checklist;
    expect(keepHolders(same, NAMES)).toBe(same);
  });

  it("ne garde les porteurs ni dans un modèle ni en refaisant la sortie ni dans le fichier donné", () => {
    const model = makeModel("Rando", held(["Alex"]).checklist, "", "toute", "1")!;
    expect(JSON.stringify(model)).not.toContain("Alex");
    expect(applyModel([], model)).toEqual([{ label: "Corde", done: false }]);
    expect(startAgain(held(["Alex"]), "s2", now).checklist).toEqual([{ label: "Corde", done: false }]);
    expect(writeGiven(held(["Alex"]), "s3", now).text).not.toContain("Alex");
    expect(addItem([], "Corde")).toEqual([{ label: "Corde", done: false }]);
  });

  it("ne perd rien quand deux fenêtres écrivent", () => {
    const base = held(["Alex"]);
    const mine = held(["Alex", "Camille"]);
    const stored = held(["Alex", "Sacha"]);
    stored.checklist[0].done = true;
    const merged = mergeOutings(base, mine, stored, now.toISOString());
    expect(merged.checklist).toEqual([{ label: "Corde", done: true, holders: ["Alex", "Camille", "Sacha"] }]);
    expect(holdersOf(mergeOutings(base, held([]), stored, now.toISOString()))).toEqual(["Sacha"]);
  });

  it("n’écrit les prénoms sur la fiche que sur demande, comme pour les déclarations", () => {
    const outing = held(["Camille"]);
    outing.checklist.push({ label: "Réchaud", done: false });
    const sheet = (includeNames: boolean) => sheetOf(outing, includeNames);
    expect(sheet(true)).toContain("porté par Camille");
    expect(sheet(true)).toContain("personne de noté");
    expect(sheet(false)).not.toContain("Camille");
    expect(sheet(false)).toContain("porté par Personne 2");
  });

  it("ne dit rien des porteurs sur la fiche tant que personne n’en a noté", () => {
    const html = sheetOf(draft(), true);
    expect(html).not.toContain("porté par");
    expect(html).not.toContain("personne de noté");
  });
});

describe("rappel complété", () => {
  const ids = (activity: Parameters<typeof reminderLines>[0], season: Parameters<typeof reminderLines>[1], glacier?: boolean) => reminderLines(activity, season, glacier).map((line) => line.id);
  const line = (id: string, glacier = false) => reminderLines("ski", "hiver", glacier).find((l) => l.id === id);

  it("ne donne aucune portée à la boussole, l’altimètre, le sifflet et le couteau : la source n’en dit rien", () => {
    for (const id of ["boussole", "altimetre", "sifflet", "couteau"]) expect(line(id)).not.toHaveProperty("scope");
  });

  it("dit le moyen d’alerte par satellite « si tu en as un »", () => {
    expect(line("alerte-satellite")?.label).toBe("Moyen d’alerte par satellite, si tu en as un (le réseau mobile manque parfois)");
  });

  it("ajoute boussole, altimètre, sifflet et couteau à toute sortie", () => {
    for (const { id } of REMINDER_ACTIVITIES) expect(ids(id, "ete-automne")).toEqual(expect.arrayContaining(["boussole", "altimetre", "sifflet", "couteau"]));
  });

  it("met DVA, pelle et sonde en trois lignes, sous de nouveaux identifiants", () => {
    expect(ids("ski", "hiver")).toEqual(expect.arrayContaining(["dva", "pelle", "sonde"]));
    expect(ids("ski", "hiver")).not.toContain("avalanche");
    for (const id of ["dva", "pelle", "sonde"]) expect(line(id)?.scope).toBe("chacun");
    expect(line("dva")?.label).toMatch(/savoir s’en servir/);
    expect(ids("randonnee", "ete-automne")).not.toContain("dva");
  });

  it("à ski, ajoute piolet et crampons selon la course et un moyen d’alerte par satellite", () => {
    expect(ids("ski", "hiver")).toEqual(expect.arrayContaining(["piolet-crampons-course", "alerte-satellite"]));
    expect(ids("randonnee", "hiver")).not.toContain("alerte-satellite");
  });

  it("n’ajoute le matériel de glacier que si un glacier est lu, sans doubler une ligne", () => {
    for (const id of ["corde-glacier", "crevasse-remontee", "crevasse-ancrage", "gants-glacier"]) expect(ids("ski", "hiver")).not.toContain(id);
    const glacier = ids("ski", "hiver", true);
    expect(glacier).toEqual(expect.arrayContaining(["baudrier", "casque", "piolet-crampons", "gants-glacier", "corde-glacier", "crevasse-remontee", "crevasse-ancrage"]));
    expect(glacier).not.toContain("piolet-crampons-course");
    expect(new Set(glacier).size).toBe(glacier.length);
    expect(line("corde-glacier", true)?.label).toBe("Corde de 40 à 60 m pour le glacier, une par cordée");
    expect(line("corde-glacier", true)).not.toHaveProperty("scope");
    for (const id of ["crevasse-remontee", "crevasse-ancrage", "gants-glacier", "baudrier"]) expect(line(id, true)?.scope).toBe("chacun");
  });

  it("garde la corde du reste de la course, sous un autre libellé, quand un glacier est lu", () => {
    const rope = (glacier: boolean) => reminderLines("alpinisme", "ete-automne", glacier).find((l) => l.id === "corde")!;
    expect(rope(false).label).toBe("Corde et matériel de cordée du groupe");
    expect(rope(true).label).toBe("Matériel de cordée pour le reste (sangles, mousquetons, corde adaptée)");
    expect(rope(true)).not.toHaveProperty("scope");
  });

  it("liste DVA, pelle et sonde à raquettes en toute saison, et dit quand la randonnée d’été ne les liste pas", () => {
    expect(ids("raquettes", "ete-automne")).toContain("dva");
    const absent = "DVA, pelle et sonde ne sont pas listés pour la randonnée en été et en automne. Cela ne veut pas dire qu’il n’y a pas de neige.";
    expect(reminderNotes("randonnee", "ete-automne", false)).toContain(absent);
    expect(reminderNotes("randonnee", "hiver", false)).not.toContain(absent);
    expect(reminderNotes("raquettes", "ete-automne", false)).not.toContain(absent);
  });

  it("dit les trois états de la lecture des glaciers, sans jamais conclure qu’il n’y en a pas", () => {
    for (const activity of ["alpinisme", "ski", "randonnee", "raquettes", ""] as const) {
      expect(reminderNotes(activity, "hiver", true)).toContain(frRappel.glacier);
      expect(reminderNotes(activity, "hiver", false)).toContain("Aucun contour de glacier lu sous ta trace : les lignes de glacier et de crevasse ne sont pas ajoutées. Les contours datent et ne disent rien de la neige.");
      expect(reminderNotes(activity, "hiver", undefined)).toContain("La traversée d’un glacier n’est pas lue : les lignes de glacier et de crevasse ne sont pas ajoutées. Cela ne veut pas dire qu’il n’y en a pas.");
    }
    expect(reminderNotes("escalade", "hiver", false)).toEqual([]);
    expect(reminderNotes("escalade", "hiver", undefined)).toEqual([]);
    expect(reminderNotes("escalade", "hiver", true)).toEqual([frRappel.glacier]);
  });

  it("garde chaque ligne entière dans la checklist", () => {
    for (const { id } of REMINDER_ACTIVITIES) for (const season of REMINDER_SEASONS) for (const l of reminderLines(id, season.id, true)) expect(l.label.length).toBeLessThanOrEqual(ITEM_MAX);
    expect(Object.values(frRappel.lines).join(" ")).not.toMatch(/\bsûr|obligatoire|feu vert|prêt\b|complète/i);
  });
});

describe("matériel daté", () => {
  it("dit que la date de vérification ne dit rien de l’état du jour", () => {
    expect(frAtelier.pack.maker).toContain("La date de vérification est la tienne : elle ne dit rien de l’état aujourd’hui.");
  });

  const gear = [{ name: "DVA fictif", weight: null }];

  it("garde deux dates facultatives, relues avec défiance", () => {
    const dated = setGearDates(gear, "DVA fictif", { since: "2023-03-12" });
    expect(dated).toEqual([{ name: "DVA fictif", weight: null, since: "2023-03-12" }]);
    expect(setGearDates(dated, "DVA fictif", { checked: "2026-11-02" })[0]).toMatchObject({ since: "2023-03-12", checked: "2026-11-02" });
    expect(setGearDates(dated, "DVA fictif", { since: "" })[0]).not.toHaveProperty("since");
    expect(parseGear(JSON.stringify(dated))).toEqual(dated);
    expect(parseGear('[{"name":"Corde","since":"2026-02-31","checked":5}]')).toEqual([{ name: "Corde", weight: null }]);
  });

  it("ne perd pas les dates quand l’objet est gardé de nouveau", () => {
    const dated = setGearDates(gear, "DVA fictif", { since: "2023-03-12" });
    expect(keepGear(dated, { name: "DVA fictif", weight: { grams: 210, basis: "pese" }, count: 1 })[0]).toEqual({ name: "DVA fictif", weight: { grams: 210, basis: "pese" }, since: "2023-03-12" });
  });

  it("dit l’ancienneté, sans jugement", () => {
    expect(ageText("2023-03-12", "2026-12-29")).toBe("il y a 3 ans et 9 mois");
    expect(ageText("2025-12-29", "2026-12-29")).toBe("il y a 1 an");
    expect(ageText("2026-11-02", "2026-12-29")).toBe("il y a 1 mois");
    expect(ageText("2026-12-20", "2026-12-29")).toBe("il y a moins d’un mois");
    expect(ageText("2027-01-02", "2026-12-29")).toBe("");
  });
});

describe("« Relire » montre le matériel", () => {
  const skiing = (patch: Partial<SavedOuting> = {}) => draft({ rating: { activity: "ski", scale: "", grade: "", source: "", year: "" }, ...patch });

  it("compte les lignes non cochées, les lignes sans porteur et les DVA non déclarés, sans prénom", () => {
    const base = skiing();
    const outing = { ...base, checklist: [{ label: "Corde", done: false, holders: ["Alex"] }, { label: "Réchaud", done: false }], details: { ...base.details, checks: { Camille: { dva: "declare" as const } } } };
    const text = kitReview(outing)!;
    expect(text).toContain("2 lignes non cochées");
    expect(text).toContain("1 ligne sans porteur");
    expect(text).toContain("DVA non déclaré pour 2 personnes sur 3");
    for (const name of NAMES) expect(text).not.toContain(name);
    expect(buildReview(outing, now).toCheck.find((l) => l.id === "materiel")?.text).toBe(text);
  });

  it("ne parle des porteurs que si quelqu’un en a noté, et des DVA à ski ou sur des passages à 30°", () => {
    expect(kitReview(draft())).toBe("Checklist : 1 ligne non cochée.");
  });

  it("ne dit rien quand il n’y a rien à compter, jamais une validation", () => {
    const base = draft({ checklist: [{ label: "Corde", done: true }] });
    expect(kitReview(base)).toBeNull();
    expect(kitReview(draft({ checklist: [] }))).toBeNull();
    expect(buildReview(base, now).toCheck.some((l) => l.id === "materiel")).toBe(false);
  });

  it("ne dit rien d’une sortie faite", () => {
    expect(buildReview(draft({ status: "faite" }), now).toCheck.some((l) => l.id === "materiel")).toBe(false);
  });

  it("compte les DVA sur une trace lue avec des passages à 30°", () => {
    const outing = draft({ checklist: [] });
    const relief = { track: trackKey(gpx), readAt: now.getTime(), slopes: { status: "ok" as const, stepM: 20, resolutionM: 13, unreadM: 0, total: 1, steepM: 200, portions: [{ fromM: 200, toM: 400, lowM: 2100, highM: 2200, maxSlope: 37, aspects: ["N" as const] }] }, glaciers: { asked: [], failed: [], truncated: false, border: [], uncovered: [], uncoveredM: 0, uncoveredTotal: 0, crossed: [], crossedTotal: 0 }, bulletin: null };
    expect(kitReview({ ...outing, prep: { ...outing.prep!, relief } })).toContain("DVA non déclaré pour 3 personnes sur 3");
  });
});

describe("ce qu’AlpiSafe dit ne pas faire", () => {
  it("« Pas évalué » dit toujours que le matériel n’est pas vérifié, même tout coché", () => {
    const done = draft({ checklist: [{ label: "Corde", done: true }] });
    for (const outing of [done, draft({ checklist: [] }), draft({ status: "faite" })])
      expect(buildReview(outing, now).notAssessed).toContainEqual(expect.objectContaining({ title: "Matériel", text: "AlpiSafe ne le vérifie pas." }));
  });

  it("dit où vont les prénoms des porteurs", () => {
    expect(frPorteurs.note).toContain("Les prénoms partent dans la copie de tes sorties et dans le compte, pas dans la préparation donnée ni le lien du programme.");
  });
});
