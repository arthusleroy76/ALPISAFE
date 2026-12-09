import { describe, expect, it } from "vitest";
import { braState, describePlace, MASSIFS, massifById, parisTime, parseBra } from "@/domain/avalanche/bra";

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
  it("connaît les 36 massifs de la notice, avec leur zone", () => {
    expect(MASSIFS).toHaveLength(36);
    expect(new Set(MASSIFS.map((m) => m.id)).size).toBe(36);
    expect(massifById(3)).toEqual({ id: 3, name: "Mont-Blanc", zone: "Alpes du Nord" });
    expect(massifById(71)?.name).toBe("Andorre");
    expect(massifById(99)).toBeNull();
  });
});
