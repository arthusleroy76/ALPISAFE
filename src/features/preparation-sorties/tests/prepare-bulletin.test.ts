import { describe, expect, it } from "vitest";
import { parseBra } from "@/features/meteo-avalanches/avalanches/logique/bra";
import type { Bulletin } from "@/features/meteo-avalanches/avalanches/logique/common";
import { mergeOutings } from "@/features/preparation-sorties/logique/sortie/merge";
import { readSavedOuting } from "@/features/preparation-sorties/logique/sortie/saved";
import { bulletinStanding, extractAt, extractOfBra, type BulletinExtract } from "@/features/preparation-sorties/logique/parcours/bulletin";
import { checkStep, newDraft, withBulletinRead, withContent, withPlace, withWhen } from "@/features/preparation-sorties/logique/parcours/draft";
import { placeKey, type PrepPlace } from "@/features/preparation-sorties/logique/parcours/prep";
import { buildReview } from "@/features/preparation-sorties/logique/parcours/review";
import { prepStates } from "@/features/preparation-sorties/logique/parcours/states";
import { readFileSync } from "node:fs";

const place: PrepPlace = { kind: "massif", name: "Belledonne", where: "France", lat: 45.2, lng: 6, zoom: 11, source: "alpisafe", url: null };
const at = (iso: string) => Date.parse(iso);
const now = at("2026-12-23T18:00:00+01:00");
const key = placeKey(place);
const draft = () => newDraft(place, new Date(now), "s1");

const zone: Bulletin = {
  id: "fictif", publishedAt: at("2026-12-23T17:00:00+01:00"), validFrom: at("2026-12-23T17:00:00+01:00"), validTo: at("2026-12-24T17:00:00+01:00"),
  nextUpdate: null, regions: ["Région Fictive", "Autre Région Fictive"],
  ratings: [{ level: 3, word: "marqué", subdivision: "−", period: "earlier", elevation: "au-dessus de 2200 m" }],
  problems: [{ type: "wind_slab", label: "Neige soufflée", period: "all_day", elevation: "au-dessus de 2200 m", aspects: ["N", "NE"], text: "Texte fictif non repris." }],
  attribution: [{ name: "Service fictif", url: "https://avalanche.report" }],
  rings: [[[[5, 44], [7, 44], [7, 46], [5, 46], [5, 44]]]],
};
const xml = readFileSync("tests/fixtures/bra-belledonne.xml", "utf8");
const bra = { ...parseBra(xml)!, publishedAt: at("2026-12-23T16:00:00+01:00"), validTo: at("2026-12-24T18:00:00+01:00") };
const slf = () => extractAt("slf", [zone], place, now)!;
const french = () => extractOfBra(bra, key, now)!;

describe("extrait du bulletin d'avalanche", () => {
  it("reprend les valeurs publiées d'un bulletin SLF, sans ses textes ni ses contours", () => {
    expect(slf()).toEqual({
      service: "slf", zone: "Région Fictive, Autre Région Fictive", authors: ["Service fictif"], place: key, readAt: now,
      publishedAt: zone.publishedAt, validFrom: zone.validFrom, validTo: zone.validTo,
      ratings: [{ level: 3, word: "marqué", subdivision: "−", elevation: "au-dessus de 2200 m", period: "earlier", evolution: null }],
      problems: [{ type: "wind_slab", label: "Neige soufflée", period: "all_day", elevation: "au-dessus de 2200 m", aspects: ["N", "NE"] }],
      aspects: [], warning: "",
    });
    expect(extractAt("euregio", [zone], place, now)?.service).toBe("euregio");
  });

  it("reprend les niveaux, l'évolution et les pentes du bulletin de Météo-France", () => {
    const extract = french();
    expect(extract).toMatchObject({ service: "france", zone: bra.massif, validFrom: null, validTo: bra.validTo, aspects: bra.aspects });
    expect(extract.ratings).toEqual(bra.levels.map(({ level, where, evolution }) => ({ level, word: expect.any(String), subdivision: "", elevation: where, period: "all_day", evolution })));
  });

  it("ne garde rien d'un point sans bulletin ni d'un bulletin expiré", () => {
    expect(extractAt("slf", [], place, now)).toBeNull();
    expect(extractAt("slf", [zone], { lat: 10, lng: 10 }, now)).toBeNull();
    expect(extractAt("slf", [zone], place, zone.validTo)).toBeNull();
    expect(extractOfBra(bra, key, bra.validTo)).toBeNull();
  });

  it("dit l'expiration à l'affichage et les jours couverts en heure locale du massif", () => {
    const extract = slf();
    expect(bulletinStanding(extract, "2026-12-24", now)).toEqual({ state: "valable", covers: true });
    expect(bulletinStanding(extract, "2026-12-25", now)).toEqual({ state: "valable", covers: false });
    expect(bulletinStanding(extract, "2026-12-22", now).covers).toBe(false);
    expect(bulletinStanding(extract, "", now).covers).toBeNull();
    expect(bulletinStanding(extract, "2026-12-24", extract.validTo).state).toBe("expire");
    expect(bulletinStanding(extract, "2026-12-24", extract.validFrom! - 1).state).toBe("a-venir");
    // Une fin de validité à minuit, heure suisse, ne couvre pas le jour qui commence.
    expect(bulletinStanding({ ...extract, validTo: at("2026-12-25T00:00:00+01:00") }, "2026-12-25", now).covers).toBe(false);
    // Météo-France n'annonce pas de début : la diffusion en tient lieu.
    expect(bulletinStanding(french(), "2026-12-22", now).covers).toBe(false);
  });
});

describe("extrait gardé avec la sortie", () => {
  const kept = () => withBulletinRead(withBulletinRead(draft(), slf()), french());

  it("se relit tel quel, et une sortie d'avant le champ s'ouvre sans perte", () => {
    expect(readSavedOuting(kept())?.prep?.bulletins).toEqual(kept().prep!.bulletins);
    const old = JSON.parse(JSON.stringify(withContent(draft(), "conditions", { prep: { access: "" }, planB: { note: "Demi-tour au col" } })));
    delete old.prep.bulletins;
    const read = readSavedOuting(old)!;
    expect(read.prep?.bulletins).toEqual({});
    expect(read.planB.note).toBe("Demi-tour au col");
  });

  it("écarte ce qui est abîmé et borne la taille", () => {
    const huge = "x".repeat(100_000);
    const stored = JSON.parse(JSON.stringify(kept()));
    stored.prep.bulletins = {
      slf: { ...slf(), zone: huge, warning: huge, authors: Array(50).fill(huge), ratings: Array(50).fill({ level: 9, word: huge, elevation: huge, period: huge }), problems: Array(50).fill({ label: huge, aspects: Array(50).fill("N"), elevation: huge, type: "inconnu" }), url: "javascript:alert(1)" },
      euregio: { ...slf(), validTo: "demain" },
      france: { ...slf() },
      autre: slf(),
    };
    const bulletins = readSavedOuting(stored)!.prep!.bulletins;
    expect(Object.keys(bulletins)).toEqual(["slf"]);
    expect(JSON.stringify(bulletins).length).toBeLessThan(10_000);
    expect(bulletins.slf!.ratings[0]).toMatchObject({ level: null, period: "all_day" });
    expect(bulletins.slf!.problems[0]).toMatchObject({ aspects: ["N"] });
    expect(bulletins.slf!.problems[0].type).toBeUndefined();
    expect(bulletins.slf).not.toHaveProperty("url");
  });

  it("garde un extrait par service : une nouvelle lecture remplace la précédente", () => {
    const next: BulletinExtract = { ...slf(), readAt: now + 1000 };
    const outing = withBulletinRead(kept(), next);
    expect(outing.prep!.bulletins.slf?.readAt).toBe(now + 1000);
    expect(outing.prep!.bulletins.france).toBeDefined();
    expect(withBulletinRead(draft(), { ...next, place: "0.0000,0.0000" })).toEqual(draft());
  });

  it("ne perd rien quand deux écrans lisent deux services", () => {
    const base = draft();
    const merged = mergeOutings(base, withBulletinRead(base, slf()), withBulletinRead(base, french()), new Date(now).toISOString());
    expect(Object.keys(merged.prep!.bulletins).sort()).toEqual(["france", "slf"]);
  });

  it("ne coche pas Conditions, et retire la coche quand un bulletin est lu après", () => {
    expect(checkStep(kept(), "conditions", now).prep!.checked.conditions).toBeUndefined();
    expect(prepStates(kept()).conditions.state).toBe("jamais");
    const noted = withContent(draft(), "conditions", { prep: { terrain: [{ id: "n1", kind: "terrain", text: "Neige dure", observedOn: "", area: "", source: "", addedOn: "", signs: [] }] } });
    const checked = checkStep(noted, "conditions", now);
    expect(prepStates(withBulletinRead(checked, slf())).conditions.state).toBe("renseignee");
  });

  it("n'est plus rendu quand le lieu change, et la feuille le dit", () => {
    expect(buildReview(kept(), new Date(now)).bulletins.shown.map((b) => b.service)).toEqual(["slf", "france"]);
    const moved = buildReview(withPlace(kept(), { ...place, name: "Écrins", lat: 44.9 }), new Date(now));
    expect(moved.bulletins).toEqual({ shown: [], elsewhere: true });
    expect(buildReview(draft(), new Date(now)).bulletins).toEqual({ shown: [], elsewhere: false });
  });
});

describe("retours et notes de la feuille", () => {
  const note = (id: string, kind: "terrain" | "perso", text: string, observedOn = "") => ({ id, kind, text, observedOn, area: kind === "terrain" ? "Col Fictif" : "", source: kind === "terrain" ? "Gardien fictif" : "", addedOn: "", signs: kind === "terrain" ? (["recente"] as const).slice() : [] });

  it("forment une partie à part : les retours d'abord, datés, puis les notes", () => {
    const outing = withContent(withWhen(draft(), { date: "2026-12-24" }), "conditions", { prep: { terrain: [note("p", "perso", "Partir tôt"), note("a", "terrain", "Vieux retour", "2026-12-01"), note("b", "terrain", "Retour d'hier", "2026-12-22")] } });
    const review = buildReview(outing, new Date(2026, 11, 23, 15));
    expect(review.notes.map((line) => line.text)).toEqual(["Retour d'hier", "Vieux retour", "Partir tôt"]);
    expect(review.notes[0]).toMatchObject({ title: "Retour de terrain", action: "Modifier", detail: expect.stringMatching(/^Observé hier \(mardi 22 décembre\) · Lieu : Col Fictif · Source : Gardien fictif · Signes notés : /) });
    expect(review.notes[2]).toMatchObject({ title: "Note personnelle", detail: "" });
    expect(review.filled.some((line) => line.id.startsWith("note-"))).toBe(false);
  });
});
