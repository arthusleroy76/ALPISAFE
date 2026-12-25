import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { braState, describePlace, MASSIFS, massifById, parisTime, parseBra } from "@/features/meteo-avalanches/avalanches/logique/bra";

/** Forme du « Descriptif technique des informations du bulletin avalanche » de Météo-France (26/10/2023). */
const bra = ({ risk = `RISQUE1="2" EVOLURISQUE1="" LOC1="&lt;2100" ALTITUDE="2100" RISQUE2="3" EVOLURISQUE2="2" LOC2="&gt;2100" RISQUEMAXI="3"`, extra = "" } = {}) => `<?xml version="1.0" encoding="UTF-8" standalone="yes" ?>
<?xml-stylesheet type="text/xsl" href="../web/bra.xslt"?>
<BULLETINS_NEIGE_AVALANCHE TYPEBULLETIN="BRA" ID="8" MASSIF="Belledonne" DATEBULLETIN="2026-12-09T16:00:00" DATEECHEANCE="2026-12-10T18:00:00" DATEVALIDITE="2026-12-10T18:00:00" DATEDIFFUSION="2026-12-09T16:12:00" AMENDEMENT="false">
<DateValidite>2026-12-10T18:00:00</DateValidite>
<CARTOUCHERISQUE>
<RISQUE ${risk} COMMENTAIRE="Au-dessus de 2100m risque marqué évoluant en risque limité, plus bas risque limité." RISQUEMAXIJ2="2" DATE_RISQUE_J2="2026-12-11T00:00:00"/>
<PENTE NE="true" E="false" SE="false" S="true" SW="false" W="true" NW="true" N="false" COMMENTAIRE="Pentes raides ombragées"/>
<ACCIDENTEL>Plaques à vent sensibles au passage d'un skieur.</ACCIDENTEL>
<NATUREL>Quelques coulées en mi-journée.</NATUREL>
<RESUME>Départs spontanés : quelques coulées.
Déclenchements skieurs : plaques à vent.</RESUME>
<RisqueJ2>risque limité</RisqueJ2>
<CommentaireRisqueJ2>Tendance à la baisse.</CommentaireRisqueJ2>
<AVIS/>
<VIGILANCE/>
<ImageRisque>montagne_risques_8.png</ImageRisque>
</CARTOUCHERISQUE>
<STABILITE><SitAvalTyp SAT1="1" SAT2=""/><TEXTE>Neige soufflée récente.
DEPARTS SPONTANES : peu probables.</TEXTE></STABILITE>
${extra}
</BULLETINS_NEIGE_AVALANCHE>`;

describe("bulletin de Météo-France (BRA)", () => {
  it("lit le massif, les dates, les deux niveaux par altitude et les pentes, sans rien ajouter", () => {
    const read = parseBra(bra());
    expect(read).toMatchObject({
      massifId: 8, massif: "Belledonne", amended: false,
      writtenAt: parisTime("2026-12-09T16:00:00"), publishedAt: parisTime("2026-12-09T16:12:00"), validTo: parisTime("2026-12-10T18:00:00"),
      levels: [{ level: 2, where: "en dessous de 2100 m", evolution: null }, { level: 3, where: "au-dessus de 2100 m", evolution: 2 }],
      maxLevel: 3, summary: "Au-dessus de 2100m risque marqué évoluant en risque limité, plus bas risque limité.",
      aspects: ["NE", "S", "O", "NO"], aspectsNote: "Pentes raides ombragées", warning: "",
      text: "Départs spontanés : quelques coulées.\nDéclenchements skieurs : plaques à vent.",
      stability: "Neige soufflée récente.\nDEPARTS SPONTANES : peu probables.",
      trend: { level: 2, word: "risque limité", text: "Tendance à la baisse.", day: parisTime("2026-12-11T00:00:00") },
    });
  });
  it("lit les textes publiés en CDATA, comme dans l'exemple de la documentation de Météo-France", () => {
    const read = parseBra(bra().replace("<RisqueJ2>risque limité</RisqueJ2>", "<RisqueJ2><![CDATA[Indice de risque limité]]></RisqueJ2>")
      .replace(/<RESUME>[\s\S]*?<\/RESUME>/, "<RESUME><![CDATA[Départs spontanés : coulées.\n\nDéclenchements skieurs : plaques. ]]></RESUME>"));
    expect(read?.trend?.word).toBe("Indice de risque limité");
    expect(read?.text).toBe("Départs spontanés : coulées.\n\nDéclenchements skieurs : plaques.");
  });
  it("garde un seul niveau quand le bulletin ne distingue rien", () => {
    const read = parseBra(bra({ risk: `RISQUE1="1" EVOLURISQUE1="" LOC1="" ALTITUDE="" RISQUE2="" EVOLURISQUE2="" LOC2="" RISQUEMAXI="1"` }));
    expect(read?.levels).toEqual([{ level: 1, where: null, evolution: null }]);
  });
  it("dit une distinction géographique telle quelle", () => {
    expect(describePlace("E", "")).toBe("partie est du massif");
    expect(describePlace("N", "")).toBe("partie nord du massif");
    expect(describePlace(">2400", "2400")).toBe("au-dessus de 2400 m");
    expect(describePlace("bizarre", "")).toBe("zone « bizarre »");
  });
  it("garde l'avis de fort risque, et les anciens textes quand le résumé manque", () => {
    const read = parseBra(bra({ extra: "" }).replace("<AVIS/>", "<AVIS>fort risque d'avalanche</AVIS>").replace(/<RESUME>[\s\S]*?<\/RESUME>/, ""));
    expect(read?.warning).toBe("fort risque d'avalanche");
    expect(read?.text).toBe("Départs spontanés : Quelques coulées en mi-journée.\nDéclenchements skieurs : Plaques à vent sensibles au passage d'un skieur.");
  });
  it("écarte un bulletin sans niveau lisible ou sans validité : rien n'est deviné", () => {
    expect(parseBra(bra({ risk: `RISQUE1="" LOC1="" RISQUE2=""` }))).toBeNull();
    expect(parseBra(bra({ risk: `RISQUE1="7" LOC1="" RISQUE2=""` }))).toBeNull();
    expect(parseBra(bra().replace(/DATEVALIDITE="[^"]*"/, "").replace(/<DateValidite>.*<\/DateValidite>/, ""))).toBeNull();
  });
  it("refuse ce qui n'est pas un bulletin, et toute déclaration d'entités", () => {
    expect(parseBra("")).toBeNull();
    expect(parseBra("<html><body>Erreur</body></html>")).toBeNull();
    expect(parseBra(`<?xml version="1.0"?><!DOCTYPE x [<!ENTITY a "b">]>${bra().split("?>").slice(2).join("?>")}`)).toBeNull();
    expect(parseBra("{\"code\":900901}")).toBeNull();
  });
  it("lit les heures publiées à l'heure de Paris, hiver comme été", () => {
    expect(new Date(parisTime("2026-12-10T18:00:00")!).toISOString()).toBe("2026-12-10T17:00:00.000Z");
    expect(new Date(parisTime("2026-04-10T18:00:00")!).toISOString()).toBe("2026-04-10T16:00:00.000Z");
    expect(parisTime("pas une date")).toBeNull();
    expect(parisTime("2026-02-30T18:00:00")).toBeNull();
  });
  it("dit expiré dès la fin de validité", () => {
    const { validTo } = parseBra(bra())!;
    expect(braState({ validTo }, validTo - 1)).toBe("valable");
    expect(braState({ validTo }, validTo)).toBe("expire");
  });
  it("connaît les 35 massifs publiés, avec leur zone, sans l'Andorre", () => {
    expect(MASSIFS).toHaveLength(35);
    expect(new Set(MASSIFS.map((m) => m.id)).size).toBe(35);
    expect(massifById(3)).toEqual({ id: 3, name: "Mont-Blanc", zone: "Alpes du Nord" });
    expect(massifById(71)).toBeNull();
    expect(massifById(99)).toBeNull();
  });
});

describe("rubriques complètes du bulletin de Météo-France", () => {
  const fixture = readFileSync("tests/fixtures/bra-belledonne.xml", "utf8");
  const day = (value: string) => parisTime(`${value}T00:00:00`);
  const details = (xml: string) => parseBra(xml)!.details!;
  const read = details(fixture);
  const without = (tag: string) => details(fixture.replace(new RegExp(`<${tag}[ >][\\s\\S]*</${tag}>`), ""));

  it("traduit les situations avalancheuses, sans répéter ni deviner un code inconnu", () => {
    expect(read.situations).toEqual([{ type: "wind_slab", label: "neige ventée" }, { type: "persistent_weak_layers", label: "couche fragile persistante" }]);
    const codes = (one: string, two: string) => details(fixture.replace('SAT1="2" SAT2="3"', `SAT1="${one}" SAT2="${two}"`)).situations.map((s) => s.type);
    expect(codes("1", "4")).toEqual(["new_snow", "wet_snow"]);
    expect(codes("5", "6")).toEqual(["gliding_snow", "no_distinct_avalanche_problem"]);
    expect(codes("9", "")).toEqual([]);
    expect(codes("2", "2")).toEqual(["wind_slab"]);
  });
  it("lit la qualité de la neige sur plusieurs lignes", () => {
    expect(read.quality).toBe("Enneigement fictif.\nQualité de la neige : texte fictif.");
  });
  it("lit l'épaisseur par altitude et versant, et l'enneigement continu", () => {
    expect(read.depth).toEqual({
      at: day("2026-12-09"), north: 1150, south: 1350,
      levels: [{ altitude: 1500, north: 12, south: 7 }, { altitude: 2000, north: 63, south: 41 }, { altitude: 2500, north: 111, south: 77 }],
    });
    const blank = details(fixture.replace('N="12" S="7"', 'N="-1" S=""').replace('LimiteSud="1350"', 'LimiteSud="-1"'));
    expect(blank.depth?.south).toBeNull();
    expect(blank.depth?.levels[0]).toEqual({ altitude: 1500, north: null, south: null });
  });
  it("distingue analyse et prévision par le jour de rédaction, heure de Paris", () => {
    expect(read.fresh?.altitude).toBe(1800);
    expect(read.fresh?.days.map((d) => d.forecast)).toEqual([false, false, false, false, true, true]);
    expect(read.fresh?.days[2]).toEqual({ at: day("2026-12-08"), forecast: false, min: 0, max: 0, rain: 4 });
    expect(read.fresh?.days[0].rain).toBeNull();
    const written = (value: string) => details(fixture.replace('DATEBULLETIN="2026-12-09T16:00:00"', `DATEBULLETIN="${value}"`)).fresh!.days.map((d) => d.forecast);
    expect(written("2026-12-09T23:59:00")).toEqual([false, false, false, false, true, true]);
    expect(written("2026-12-10T00:00:00")).toEqual([false, false, false, false, false, true]);
    expect(written("")).toEqual([null, null, null, null, null, null]);
  });
  it("lit la météo du bulletin : moments, vents, limite pluie-neige, temps et mer de nuages", () => {
    expect(read.weather).toMatchObject({ windAltitudes: [2000, 3000], comment: "Commentaire météo fictif." });
    const times = read.weather!.times;
    expect(times.map((t) => t.moment)).toEqual(["nuit", "matin", "après-midi", "soir"]);
    expect(times[0]).toEqual({
      at: parisTime("2026-12-10T06:00:00"), moment: "nuit", sky: "neige faible", rainSnow: 1300, iso0: 1700, cloudSea: null,
      winds: [{ from: "NO", speed: 25 }, { from: "N", speed: 45 }],
    });
    expect(times[1].rainSnow).toBe("sec");
    expect(times[1].winds[0]?.from).toBe("variable");
    expect(times[2]).toMatchObject({ sky: "mer de nuage", cloudSea: 1400 });
    expect(times[2].winds[0]?.from).toBe("variable");
    expect(times[3].sky).toBe("averses de neige avec ciel couvert");
    const odd = details(fixture.replace('TEMPSSENSIBLE="61" MERNUAGES', 'TEMPSSENSIBLE="999" MERNUAGES').replace('ISO0="1700" PLUIENEIGE="1300"', 'ISO0="-1" PLUIENEIGE=""'));
    expect(odd.weather!.times[0]).toMatchObject({ sky: null, iso0: null, rainSnow: null });
  });
  it("réunit par jour le degré maximal et la neige fraîche des jours passés", () => {
    expect(read.week?.altitude).toBe(1800);
    expect(read.week?.days).toHaveLength(7);
    expect(read.week?.days[0]).toEqual({ at: day("2026-12-03"), level: 1, snow: null });
    expect(read.week?.days[1]).toEqual({ at: day("2026-12-04"), level: 2, snow: { min: 4, max: 9 } });
    expect(read.week?.days[5].level).toBeNull();
  });
  it("laisse vide une rubrique absente ou illisible, sans perdre le bulletin", () => {
    expect(without("QUALITE").quality).toBe("");
    expect(without("ENNEIGEMENT").depth).toBeNull();
    expect(without("BSH").week).toBeNull();
    expect(details(fixture.replace(/<BSH>[\s\S]*<\/BSH>/, "").replace(/<NEIGEFRAICHE[\s\S]*<\/NEIGEFRAICHE>/, "")).fresh).toBeNull();
    expect(details(fixture.replace(/<METEO [\s\S]*?<\/METEO>/, "")).weather).toBeNull();
    const bare = parseBra(fixture.replace(/<STABILITE>[\s\S]*<\/BSH>/, "<QUALITE/><ENNEIGEMENT/><METEO>??</METEO>"))!;
    expect(bare.levels).toHaveLength(2);
    expect(bare.details).toEqual({ situations: [], quality: "", depth: null, fresh: null, weather: null, week: null });
  });
});
