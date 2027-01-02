import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { NightInfo } from "@/features/refuges/composants/catalogue/NightHut";
import { StructureSheet } from "@/features/refuges/composants/catalogue/StructureSheet";
import { TextsProvider } from "@/features/refuges/composants/catalogue/texts";
import { buildCatalogue } from "@/features/refuges/logique/catalogue/build";
import { fitsNature, VALID_DAYS } from "@/features/refuges/logique/catalogue/claims";
import { formatPhone, readEmails, readPhones } from "@/features/refuges/logique/catalogue/contacts";
import { changesBetween } from "@/features/refuges/logique/catalogue/history";
import { readStructure, withoutPersonalData } from "@/features/refuges/logique/catalogue/osm";
import { fr } from "@/shared/i18n/refuges/fr";
import { claim, structure, TODAY } from "./fixtures-catalogue";

// Numéros fictifs : tranches ARCEP 01 99 00 et 06 39 98 réservées à la fiction, suites inventées ailleurs.
const kept = (value: string) => readPhones(value).kept;

describe("téléphone : fixes seulement", () => {
  it.each([
    ["+33 1 99 00 12 34", "+33199001234"],
    ["+33-1-99-00-12-34", "+33199001234"],
    ["+39 0165-000000", "+390165000000"],
    ["+39 0342 00000", "+39034200000"],
    ["0033 4 00 00 00 01", "+33400000001"],
    ["+33 (0)1 99 00 12 34", "+33199001234"],
    ["+33 01.99.00.12.34", "+33199001234"],
    ["+33 9 00 00 00 01", "+33900000001"],
    ["+39 0165 000000", "+390165000000"],
    ["+39 (0)165 000000", "+390165000000"],
    ["+41 27 000 00 00", "+41270000000"],
    ["+423 230 00 00", "+4232300000"],
    ["+43 662 000000", "+43662000000"],
    ["+43 662/000000", "+43662000000"],
    ["+43 6542 00000", "+43654200000"],
    ["+43 5254 0000", "+4352540000"],
    ["+49 8821 00000", "+49882100000"],
    ["+386 4 500 00 00", "+38645000000"],
    ["+34 972 000 000", "+34972000000"],
    ["+376 800 000", "+376800000"],
  ])("%s est gardé", (written, normalized) => {
    expect(readPhones(written)).toEqual({ kept: [normalized], held: [] });
  });

  it.each([
    "+33 6 39 98 00 01", "+33 7 00 00 00 01", "+33 8 92 00 00 00", "01 99 00 12 34", "199001234", "+1 202 555 0100",
    "+39 347 000 0000", "+39 0347 000 0000", "+39 0878 000000", "+41 79 000 00 00", "+423 660 00 00",
    "+43 650 0000000", "+43 660 0000000", "+43 664 0000000", "+43 676 0000000", "+43 699 00000000", "+49 151 00000000", "+49 800 0000000",
    "+386 41 000 000", "+34 600 000 000", "+34 900 000 000", "+376 300 000",
    "+33 1 99 00 12", "+33 1 99 00 12 34 56", "+33 1 99 00 12 34 (soir)", "+43 5254 0000 / 0001",
    "+39 0345 000 0000", "+39 0333 000 000 0", "+43 5254 0000 - 0001", "+39 0165 00000-01",
  ])("%s est retenu", (written) => {
    const { kept: published, held } = readPhones(written);
    expect(published).toEqual([]);
    expect(held.length).toBeGreaterThan(0);
  });

  it.each([";", ",", " / "])("plusieurs numéros séparés par « %s » : lus un par un", (separator) => {
    const written = ["+33 1 99 00 12 34", "+33 6 39 98 00 01", "+39 0165 000000"].join(separator);
    expect(kept(written)).toEqual(["+33199001234", "+390165000000"]);
    expect(readPhones(written).held).toHaveLength(1);
  });

  it("affichage groupé", () => {
    expect(["+33199001234", "+41270000000", "+34972000000", "+4232300000", "+390165000000"].map(formatPhone))
      .toEqual(["+33 1 99 00 12 34", "+41 27 000 00 00", "+34 972 000 000", "+423 230 00 00", "+39 016 500 0000"]);
  });
});

describe("e-mail : celui du refuge seulement", () => {
  const name = "Refuge de la Pierre Fictive";
  it.each([
    "info@example.org", "Rifugio.Fictive@example.org", "stuedlhuette@example.org", "hütte@example.org", "koca-2@example.org",
    "prenotazioni@example.org", "pierre@example.org", "lafictive2000@example.org", "refuge.de.la.pierre@example.org", "huettenwirt@example.org",
  ])("%s est gardé", (email) => {
    expect(readEmails(email, name)).toEqual({ kept: [email.toLowerCase()], held: [] });
  });

  it.each([
    "jean.dupont@example.org", "thomas.hutter@example.org", "m.neuhaus@example.org", "neuhaus@example.org", "schutte@example.org",
    "teresa.b@example.org", "hans.schutte@example.org", "brigite.martin@example.org", "marc.bureau@example.org", "luc.cabanel@example.org",
    "p.pierre@example.org", "rifugio.nuovo@example.org", "de.la@example.org", "pas une adresse",
  ])("%s est retenu", (email) => {
    expect(readEmails(email, name)).toEqual({ kept: [], held: [email] });
  });

  it.each([
    ["Refuge Jean Collet", "jean.dupont"], ["Refuge du Mont Blanc", "michel.blanc"], ["Refuge du Mont Blanc", "paul.dumont"],
    ["Rotwandhaus Haus", "m.neuhaus"], ["Refuge Jean Collet", "pierre.bureau"],
  ])("%s : %s@ est retenu malgré un mot du nom", (hut, local) => {
    expect(readEmails(`${local}@example.org`, hut).kept).toEqual([]);
  });

  it.each([
    ["Rifugio Bianco", "rifugiobianco"], ["Refuge du Lac", "refuge.du.lac"], ["Stüdlhütte", "stuedlhuette"], ["Stüdlhütte", "stüdlhütte"],
    ["Refuge du Mont Blanc", "montblanc"], ["Schönbiel Hütte", "schoenbiel.huette"],
  ])("%s : %s@ est gardé", (hut, local) => {
    expect(readEmails(`${local}@example.org`, hut).held).toEqual([]);
  });

  it("plusieurs adresses et « mailto: »", () => {
    expect(readEmails("mailto:info@example.org; jean.dupont@example.org", name)).toEqual({ kept: ["info@example.org"], held: ["jean.dupont@example.org"] });
  });
});

const node = (tags: Record<string, string>, id = 1) => ({ type: "node", id, lat: 45.5, lon: 6.5, timestamp: "2026-12-01T00:00:00Z", tags });
const HUT = {
  tourism: "alpine_hut", name: "Refuge Fictif", phone: "+33 1 99 00 12 34; +33 6 39 98 00 01", "contact:phone": "+33 6 39 98 00 01",
  email: "jean.dupont@example.org", "contact:email": "info@example.org", "check_date:phone": "2026-11-01",
  fax: "+33 1 99 00 12 35", mobile: "+33 6 39 98 00 02", "contact:mobile": "+33 6 39 98 00 03", "phone:mobile": "+33 6 39 98 00 04",
  "operator:phone": "+33 1 99 00 12 36", "contact:whatsapp": "+33 6 39 98 00 05", phone_2: "+33 1 99 00 12 37",
};
const read = (element: unknown) => {
  const result = readStructure({ element: element as Record<string, unknown>, countries: ["FR"], region: null }, TODAY);
  if ("rejected" in result) throw new Error(result.rejected);
  return result;
};
const contacts = (claims: { field: string; value: string }[]) =>
  claims.filter((c) => c.field === "telephone" || c.field === "courriel").map((c) => [c.field, c.value]);

describe("import", () => {
  const cleaned = () => withoutPersonalData({ elements: [node(HUT)] }).elements![0];

  it("le cache ne garde que les valeurs déjà filtrées", () => {
    expect(cleaned()).toEqual({
      ...node({
        tourism: "alpine_hut", name: "Refuge Fictif", phone: "+33199001234", "contact:email": "info@example.org", "check_date:phone": "2026-11-01",
      } as Record<string, string>),
      contactHeld: { telephone: 1, courriel: 1 },
    });
  });

  it("les autres écritures de contact n'entrent pas dans le cache ; les balises sans rapport restent", () => {
    const personal = [
      "telephone", "contact:tel", "tel", "gsm", "mail", "contact:mail", "e-mail", "phones", "emails", "contact:sms", "viber", "contact:viber",
      "telegram", "signal", "contact:signal", "Phone", "Contact:Email", "TEL",
    ];
    const other = ["hotel", "hotel:type", "railway:signal", "railway:signal:direction", "traffic_signals", "mailbox", "telescope", "smoking"];
    const tags = Object.fromEntries(["tourism", ...personal, ...other].map((key) => [key, key === "tourism" ? "wilderness_hut" : "x"]));
    expect(Object.keys(withoutPersonalData({ elements: [node(tags)] }).elements![0].tags as object)).toEqual(["tourism", ...other]);
  });

  it("cabane, abri, bivouac : aucun contact, ni dans le cache ni sur la fiche", () => {
    for (const tags of [{ tourism: "wilderness_hut" }, { amenity: "shelter", shelter_type: "basic_hut" }, { tourism: "alpine_hut", shelter_type: "bivouac" }]) {
      const element = node({ ...tags, phone: "+33 1 99 00 12 34", email: "info@example.org" } as unknown as Record<string, string>);
      expect(withoutPersonalData({ elements: [element] }).elements![0]).toEqual(node(tags as unknown as Record<string, string>));
      expect(contacts(read(element).structure.claims)).toEqual([]);
    }
    expect(fitsNature({ field: "telephone", value: "+33199001234" }, "cabane")).toBe(false);
    expect(fitsNature({ field: "courriel", value: "info@example.org" }, "refuge")).toBe(true);
  });

  it("refuge : mêmes contacts et mêmes retenus depuis la réponse brute ou le cache", () => {
    for (const element of [node(HUT), cleaned()]) {
      const { structure: hut, held } = read(element);
      expect(contacts(hut.claims)).toEqual([["telephone", "+33199001234"], ["courriel", "info@example.org"]]);
      expect(hut.claims.find((c) => c.field === "telephone")!.confirmedOn).toBe("2026-11-01");
      expect(held).toEqual({ telephone: 1, courriel: 1 });
    }
    expect([VALID_DAYS.telephone, VALID_DAYS.courriel]).toEqual([730, 730]);
  });

  it("le rapport compte les publiés et les retenus", () => {
    const data = { elements: [node(HUT), { type: "area", id: 100, tags: { "ISO3166-1": "FR" } }, { type: "node", id: 1 }] };
    const { contacts: counts } = buildCatalogue({
      read: [{ cell: "45_6", parts: [{ collectedOn: TODAY, data: withoutPersonalData(data) }] }], unread: [], previous: [], contours: [], today: TODAY,
    });
    expect(counts).toEqual({ telephone: { published: 1, held: 1 }, courriel: { published: 1, held: 1 } });
  });
});

describe("historique", () => {
  const at = (sourceDate: string, ...claims: ReturnType<typeof claim>[]) =>
    structure({ claims, references: [{ source: "osm", ref: "node/1", url: null, sourceDate, collectedOn: TODAY }] });
  const phone = (value: string) => claim({ field: "telephone", value });

  it("ni une apparition ni un changement de contact n'est noté", () => {
    expect(changesBetween(at("2026-01-01"), at("2026-12-01", phone("+33199001234")))).toEqual([]);
    expect(changesBetween(at("2026-01-01", phone("+33199001235")), at("2026-12-01", phone("+33199001234")))).toEqual([]);
  });
});

describe("fiche", () => {
  const render = (...claims: ReturnType<typeof claim>[]) =>
    renderToStaticMarkup(createElement(TextsProvider, { words: fr, locale: "fr" }, createElement(StructureSheet, { structure: structure({ claims }), today: TODAY, heading: null })));
  const imported = { level: "importe", confirmedOn: null, sourceDate: "2026-03-01" } as const;
  const LIMIT = /Relevée? dans OpenStreetMap, (il|elle) peut avoir changée?\./g;

  it("téléphone et e-mail sous Réservation, avec lien, limite, source et date", () => {
    const html = render(claim({ field: "telephone", value: "+33199001234", ...imported }), claim({ field: "courriel", value: "info@example.org", ...imported }));
    expect(html).toContain('<dt>Téléphone du refuge</dt><dd><a class="sheet-contact" href="tel:+33199001234">+33 1 99 00 12 34</a><small>OpenStreetMap, fiche modifiée le 1er mars 2026</small>');
    expect(html).toContain('<dt>E-mail du refuge</dt><dd><a class="sheet-contact" href="mailto:info@example.org">info@example.org</a>');
    expect(html.match(LIMIT)).toHaveLength(2);
    expect(html.indexOf("<h4>Réservation</h4>")).toBeLessThan(html.indexOf("Téléphone du refuge"));
    expect(html.indexOf("Téléphone du refuge")).toBeLessThan(html.indexOf("Services et équipements"));
  });

  it("deux numéros : côte à côte, sans contradiction", () => {
    const html = render(claim({ field: "telephone", value: "+33199001234", ...imported }), claim({ field: "telephone", value: "+33199001235", ...imported }));
    expect(html.match(/href="tel:/g)).toHaveLength(2);
    expect(html).not.toContain("contredisent");
    expect(html.match(LIMIT)).toHaveLength(1);
  });

  it("valeur de plus de deux ans : dite dernière information, le lien reste", () => {
    const html = render(claim({ field: "telephone", value: "+33199001234", ...imported, sourceDate: "2024-03-01" }));
    expect(html).toContain('Dernière information : <a class="sheet-contact" href="tel:+33199001234">');
    expect(html.match(LIMIT)).toHaveLength(1);
  });

  const expired = { ...imported, sourceDate: "2024-03-01" };
  const LAST = /Dernière information : <a class="sheet-contact"/g;

  it("deux numéros, dont un périmé : lui seul porte la mention", () => {
    const html = render(
      claim({ field: "telephone", value: "+33199001234", ...imported }), claim({ field: "telephone", value: "+33199001235", ...imported }),
      claim({ field: "telephone", value: "+33199001236", ...expired }),
    );
    expect(html.match(/href="tel:/g)).toHaveLength(3);
    expect(html.match(LAST)).toHaveLength(1);
    expect(html).toContain('Dernière information : <a class="sheet-contact" href="tel:+33199001236">');
  });

  it("deux numéros périmés : chacun dit dernière information, sans parler de saisies différentes", () => {
    const html = render(claim({ field: "telephone", value: "+33199001234", ...expired }), claim({ field: "telephone", value: "+33199001235", ...expired }));
    expect(html.match(LAST)).toHaveLength(2);
    expect(html).not.toContain("différentes selon les saisies");
  });

  it("nuit en refuge : le contact est montré quand il existe, avec sa limite", () => {
    const html = renderToStaticMarkup(createElement(NightInfo, {
      structure: structure({ claims: [claim({ field: "telephone", value: "+33199001234", ...imported }), claim({ field: "courriel", value: "info@example.org", ...imported })] }),
      today: TODAY,
    }));
    expect(html).toContain("<dt>Téléphone du refuge</dt>");
    expect(html).toContain('href="tel:+33199001234"');
    expect(html).toContain("<dt>E-mail du refuge</dt>");
    expect(html.match(LIMIT)).toHaveLength(2);
  });

  it("absents : ni ligne ni mention parmi les inconnus", () => {
    const html = render();
    expect(html).not.toContain("Téléphone");
    expect(html).not.toContain("E-mail");
    expect(html).not.toContain("e-mail du refuge");
  });
});
