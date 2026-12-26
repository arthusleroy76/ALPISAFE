import { describe, expect, it } from "vitest";
import { frProgramme as t } from "@/shared/i18n/fr-programme";
import { readProgramme, programmeText, type Programme } from "../logique/programme";
import { NUMBERS_READ_ON, RESCUE } from "../logique/secours";

const lateText = "Si l’heure de retour prévue est passée et que tu n’arrives pas à joindre la personne, appelle les secours du pays de la sortie, ou le 112. Donne-leur ce que tu lis ici : lieu, départ, retour prévu, refuge, matériel. Ce programme montre ce qui était prévu, pas où la personne se trouve. Il ne prévient personne.";
const forbidden = /sûr|suivi|pas d[’']inquiétude|prévenus|attends|patiente|\d+\s*(minutes?|heures?)(?![\p{L}])|au bout de|après \d/iu;

describe("numéros de secours", () => {
  it("donne les dix pays, chaque numéro et chaque exception", () => {
    expect(RESCUE.map(({ country, number, exception }) => [country, number, exception ? `${exception.place} : ${exception.number}` : ""])).toEqual([
      ["France", "112", ""],
      ["Suisse", "1414", "Valais : 144"],
      ["Italie", "112", "Vénétie : 118"],
      ["Autriche", "140", "Vorarlberg : 144"],
      ["Allemagne", "112", ""],
      ["Slovénie", "112", ""],
      ["Liechtenstein", "144", ""],
      ["Monaco", "112", ""],
      ["Espagne", "112", ""],
      ["Andorre", "112", ""],
    ]);
  });

  it("garde la source de chaque pays et la date de lecture", () => {
    expect(NUMBERS_READ_ON).toBe("2026-12-26");
    expect(Object.fromEntries(RESCUE.map(({ country, sources }) => [country, sources]))).toEqual({
      France: ["https://www.service-public.gouv.fr/particuliers/vosdroits/F33954"],
      Suisse: ["https://www.rega.ch/en/about-us/contact/emergency-numbers"],
      Italie: ["https://www.cnsas.it/richiesta-di-soccorso/", "https://www.cnsas.veneto.it/"],
      Autriche: ["https://bergrettung.at/tipps/notruf-absetzen/"],
      Allemagne: ["https://www.bayernportal.de/dokumente/leistung/67220935277"],
      Slovénie: ["https://www.gov.si/teme/klic-na-112"],
      Liechtenstein: ["https://www.bergrettung.li/"],
      Monaco: ["https://pompiers.gouv.mc/contact"],
      Espagne: ["http://administracion.gob.es/tu-espacio-europeo/derechos-obligaciones/ciudadanos/asistencia-sanitaria/numeros-urgencia"],
      Andorre: ["https://visitandorra.com/en/public-services/in-case-of-emergency/"],
    });
  });

  it("écrit au mot près le texte du proche, la phrase sous le tableau et la ligne de l'envoi", () => {
    expect(t.late.text).toBe(lateText);
    expect(t.late.note("26 décembre 2026")).toBe("Le 112 répond aussi dans ces dix pays. Sans aucun réseau, il ne passe pas. Sans carte SIM, ne compte pas dessus. Numéros lus le 26 décembre 2026.");
    expect(t.share.back).toBe("Préviens ton proche quand tu es rentré.");
    expect(`${lateText} ${t.late.note("26 décembre 2026")}`).not.toMatch(forbidden);
  });
});

describe("texte à coller, en cas de retard", () => {
  const result = readProgramme(`#${Buffer.from(JSON.stringify({ v: 1, at: 1, t: "Sortie fictive", rh: "18:30" })).toString("base64url")}`);
  const text = programmeText((result as { programme: Programme }).programme);
  const late = text.slice(text.indexOf("Pas rentré à l’heure ?"));

  it("reprend le texte, les pays qui diffèrent du 112, puis le 112 ailleurs et sa réserve", () => {
    expect(late.split("\n")).toEqual(["Pas rentré à l’heure ?", lateText, "Suisse : 1414 (Valais : 144)", "Italie : 112 (Vénétie : 118)", "Autriche : 140 (Vorarlberg : 144)", "Liechtenstein : 144", "Ailleurs en Europe : 112", "Sans aucun réseau, le 112 ne passe pas. Sans carte SIM, ne compte pas dessus. Numéros lus le 26 décembre 2026."]);
  });

  it("ne promet ni délai ni prévenance", () => {
    expect(text).not.toMatch(/sûr|suivi|pas d[’']inquiétude|prévenus/i);
    expect(late).not.toMatch(forbidden);
  });
});
