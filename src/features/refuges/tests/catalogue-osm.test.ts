import { describe, expect, it } from "vitest";
import { VALID_DAYS } from "@/features/refuges/logique/catalogue/claims";
import { catalogueQuery, readResponse, readStructure, withoutPersonalData, type Found } from "@/features/refuges/logique/catalogue/osm";

const TODAY = "2026-12-25";

const node = (tags: Record<string, string>, extra: Record<string, unknown> = {}) => ({
  type: "node", id: 1, lat: 45.5, lon: 6.5, timestamp: "2025-03-02T10:00:00Z", tags, ...extra,
});

const found = (tags: Record<string, string>, extra: Record<string, unknown> = {}): Found => ({
  element: node(tags, extra), countries: ["FR"], region: "Auvergne-Rhône-Alpes",
});

const read = (tags: Record<string, string>) => {
  const result = readStructure(found(tags), TODAY);
  if ("rejected" in result) throw new Error(result.rejected);
  return result.structure;
};
const claimsOf = (tags: Record<string, string>) => Object.fromEntries(read(tags).claims.map((c) => [c.field, c.value]));

describe("demande Overpass d'une case", () => {
  it("demande les hébergements, puis pays et régions dans la même réponse", () => {
    const query = catalogueQuery([6, 45, 7, 46], ["FR", "CH"]);
    expect(query).toContain("[bbox:45,6,46,7]");
    expect(query).toContain("alpine_hut|wilderness_hut");
    expect(query).toContain("basic_hut|bivouac");
    expect(query).toContain('area["ISO3166-1"~"^(FR|CH)$"]');
    expect(query).toContain('area["ISO3166-2"~"^(FR|CH)-"]["admin_level"="4"]');
  });
});

describe("réponse Overpass", () => {
  const response = {
    osm3s: { timestamp_osm_base: "2026-12-23T21:21:27Z" },
    elements: [
      node({ tourism: "alpine_hut" }), node({ tourism: "wilderness_hut" }, { id: 2 }),
      { type: "area", id: 100, tags: { "ISO3166-1": "FR", admin_level: "2" } }, { type: "node", id: 1 }, { type: "node", id: 2 },
      { type: "area", id: 101, tags: { "ISO3166-1": "IT", admin_level: "2" } }, { type: "node", id: 2 },
      { type: "area", id: 200, tags: { "ISO3166-2": "FR-ARA", name: "Auvergne-Rhône-Alpes" } }, { type: "node", id: 1 },
      { type: "area", id: 201, tags: { "ISO3166-2": "IT-23", name: "Valle d'Aosta / Vallée d'Aoste", "name:fr": "Vallée d'Aoste" } }, { type: "node", id: 2 },
    ],
  };

  it("rattache pays et région à chaque objet ; sur une frontière, les deux pays", () => {
    const { found: objects, dataDate } = readResponse(response)!;
    expect(dataDate).toBe("2026-12-23");
    expect(objects.map(({ countries, region }) => ({ countries, region }))).toEqual([
      { countries: ["FR"], region: "Auvergne-Rhône-Alpes" },
      { countries: ["FR", "IT"], region: "Vallée d'Aoste" },
    ]);
  });

  it("une réponse tronquée ou illisible n'est jamais une case vide", () => {
    expect(readResponse({ ...response, remark: "runtime error: Query timed out" })).toBeNull();
    expect(readResponse("<html>")).toBeNull();
  });

  it("des objets sans aucune zone de pays : réponse inutilisable ; rien du tout : case vide", () => {
    expect(readResponse({ elements: [node({ tourism: "alpine_hut" })] })).toBeNull();
    expect(readResponse({ elements: [node({ tourism: "alpine_hut" }), { type: "area", id: 1, tags: { "ISO3166-2": "FR-ARA" } }] })).toBeNull();
    expect(readResponse({ elements: [] })!.found).toEqual([]);
    expect(readResponse({ elements: [node({ tourism: "alpine_hut" }), { type: "area", id: 1, tags: { "ISO3166-1": "FR" } }] })!.found[0].countries).toEqual([]);
  });

  it("retire téléphone, e-mail et comptes de la réponse avant de la garder", () => {
    const raw = { elements: [node({ tourism: "alpine_hut", phone: "+33 0", "contact:email": "a@b.c", "contact:phone": "1", email: "x@y.z", name: "Refuge" }, { user: "quelqu'un", uid: 4, changeset: 9 })] };
    expect(withoutPersonalData(raw).elements![0]).toEqual(node({ tourism: "alpine_hut", name: "Refuge" }));
  });
});

describe("objet OpenStreetMap", () => {
  it.each([
    [{ tourism: "alpine_hut" }, "refuge"],
    [{ tourism: "wilderness_hut" }, "cabane"],
    [{ amenity: "shelter", shelter_type: "basic_hut" }, "abri"],
    [{ amenity: "shelter", shelter_type: "bivouac" }, "bivouac"],
    [{ tourism: "wilderness_hut", shelter_type: "bivouac" }, "bivouac"],
    [{ tourism: "wilderness_hut", name: "Bivacco Rossi" }, "bivouac"],
    [{ amenity: "shelter", shelter_type: "basic_hut", name: "Rossi-Biwak" }, "bivouac"],
    [{ tourism: "wilderness_hut", name: "Biwakschachtel Rossi" }, "bivouac"],
    [{ tourism: "alpine_hut", name: "Bivacco Rossi" }, "refuge"],
  ])("%o est « %s »", (tags, category) => {
    expect(read(tags as Record<string, string>).category).toBe(category);
  });

  it("aucun ne donne un gardiennage ni une ouverture", () => {
    const fields = read({ tourism: "alpine_hut", opening_hours: "Jun-Sep", winter_room: "yes", guardian: "yes" }).claims.map((c) => c.field);
    expect(fields).not.toContain("gardiennage");
    expect(fields).not.toContain("ouverture");
    expect(fields).not.toContain("espaceHiver");
  });

  it("garde la période habituelle et l'existence d'un espace hiver", () => {
    expect(claimsOf({ tourism: "alpine_hut", opening_hours: "Jun-Sep", winter_room: "yes", capacity: "60", "winter_room:capacity": "12", drinking_water: "no", reservation: "required" }))
      .toEqual({ periodeHabituelle: "Jun-Sep", espaceHiverExistant: "oui", capacite: "60", capaciteHiver: "12", eau: "non", reservation: "obligatoire" });
  });

  it("une donnée absente ou incompréhensible ne devient pas un « non »", () => {
    expect(claimsOf({ tourism: "alpine_hut", capacity: "environ 20", winter_room: "maybe", reservation: "members_only" })).toEqual({});
  });

  it.each([["required", "obligatoire"], ["recommended", "conseillee"], ["no", "non-necessaire"]])("reservation=%s donne « %s »", (tag, state) => {
    expect(claimsOf({ tourism: "alpine_hut", reservation: tag })).toEqual({ reservation: state });
  });

  it("reservation=yes dit qu'on peut réserver, pas s'il le faut", () => {
    expect(claimsOf({ tourism: "alpine_hut", reservation: "yes" })).toEqual({ reservationPossible: "oui" });
  });

  it("date chaque information : modification de l'objet, confirmation seulement par check_date", () => {
    const [plain] = read({ tourism: "alpine_hut", capacity: "10" }).claims;
    expect(plain).toMatchObject({ source: "osm", level: "importe", sourceDate: "2025-03-02", collectedOn: TODAY, confirmedOn: null });
    expect(read({ tourism: "alpine_hut", capacity: "10", check_date: "2026-08-01" }).claims[0].confirmedOn).toBe("2026-08-01");
  });

  it.each(["2027-01-01", "août 2026"])("check_date « %s » ne confirme rien", (checked) => {
    expect(read({ tourism: "alpine_hut", capacity: "10", check_date: checked }).claims[0].confirmedOn).toBeNull();
  });

  it("check_date:opening_hours ne confirme que la période", () => {
    const claims = read({ tourism: "alpine_hut", capacity: "10", opening_hours: "Jun-Sep", "check_date:opening_hours": "2026-07-01" }).claims;
    expect(claims.map((c) => [c.field, c.confirmedOn])).toEqual([["periodeHabituelle", "2026-07-01"], ["capacite", null]]);
  });

  it("référence l'objet et le numéro de fiche refuges.info, sans rien copier d'elle", () => {
    expect(read({ tourism: "alpine_hut", "ref:refuges.info": "123" }).references).toEqual([
      { source: "osm", ref: "node/1", url: "https://www.openstreetmap.org/node/1", sourceDate: "2025-03-02", collectedOn: TODAY },
      { source: "refuges.info", ref: "123", url: "https://www.refuges.info/point/123", sourceDate: null, collectedOn: TODAY },
    ]);
  });

  it("garde les noms avec leur langue, l'altitude lisible et les liens https", () => {
    const structure = read({ tourism: "alpine_hut", name: "Rifugio Torino", "name:fr": "Refuge Torino", alt_name: "Torino;Nouveau Torino", ele: "3375 m", website: "http://a.it", "contact:website": "https://b.it" });
    expect(structure.name).toBe("Rifugio Torino");
    expect(structure.otherNames).toEqual([{ lang: "fr", name: "Refuge Torino" }, { lang: null, name: "Torino" }, { lang: null, name: "Nouveau Torino" }]);
    expect(structure.altitude).toBe(3375);
    expect(structure.claims.find((c) => c.field === "site")?.value).toBe("https://b.it/");
    expect(read({ tourism: "alpine_hut", ele: "haut" }).altitude).toBeNull();
    expect(read({ tourism: "alpine_hut", ele: "33750" }).altitude).toBeNull();
  });

  it.each([["1,214", 1214], ["1.214 m", 1214], ["2350.000", 2350], ["2350,5", 2351]])("altitude « %s » : %i m", (ele, metres) => {
    expect(read({ tourism: "alpine_hut", ele }).altitude).toBe(metres);
  });

  it.each([
    "Jun-Sep; info@refuge.example", "voir www.refuge.example", "https://refuge.example", "réservation refuge-exemple.com",
    "Jun-Sep, tel 04 50 00 00 00", "0664/1234567", "Sur appel +39-0165-12.34.56",
  ])("une période qui porte un contact n'est pas gardée : %s", (opening_hours) => {
    expect(claimsOf({ tourism: "alpine_hut", opening_hours }).periodeHabituelle).toBeUndefined();
  });

  it.each(["2026 Jun 15-2026 Sep 20", "08:00-12:00,14:00-18:00", "2026-06-15-2026-09-20", "15.06.2026-20.09.2026", "2025-2026 Dec-Apr", "Mo-Su 00:00-24:00; PH off"])(
    "une période ordinaire reste : %s", (opening_hours) => {
      expect(claimsOf({ tourism: "alpine_hut", opening_hours }).periodeHabituelle).toBe(opening_hours);
    });

  it("un nom qui ressemble seulement à une adresse reste", () => {
    expect(read({ tourism: "alpine_hut", name: 'Refuge "Les 3.com"' }).name).toBe('Refuge "Les 3.com"');
  });

  it("un nom ou un lien qui porte un contact est écarté", () => {
    const structure = read({ tourism: "alpine_hut", name: "Refuge 04 50 00 00 00", alt_name: "a@b.example;Le Refuge", website: "https://x.example/?m=a%40b.example" });
    expect(structure.name).toBeNull();
    expect(structure.otherNames).toEqual([{ lang: null, name: "Le Refuge" }]);
    expect(structure.claims).toEqual([]);
  });

  it("ne garde l'exploitant que si c'est un club ou un organisme reconnu, sous son nom usuel", () => {
    expect(claimsOf({ tourism: "alpine_hut", operator: "CAI Sezione di Torino" }).exploitant).toBe("Club alpin italien (CAI)");
    expect(claimsOf({ tourism: "alpine_hut", operator: "DAV Sektion München" }).exploitant).toBe("Club alpin allemand (DAV)");
    expect(claimsOf({ tourism: "alpine_hut", operator: "Jeanne Martin" }).exploitant).toBeUndefined();
    expect(claimsOf({ tourism: "alpine_hut", operator: "Famille Huber (ÖAV)" }).exploitant).toBe("Club alpin autrichien (ÖAV)");
  });

  it("écarte ce qui est privé, sans coordonnées ou sans pays", () => {
    expect(readStructure(found({ tourism: "alpine_hut", access: "private" }), TODAY)).toEqual({ rejected: "accès privé ou interdit" });
    expect(readStructure(found({ tourism: "alpine_hut" }, { lat: undefined }), TODAY)).toEqual({ rejected: "sans coordonnées" });
    expect(readStructure({ ...found({ tourism: "alpine_hut" }), countries: [] }, TODAY)).toEqual({ rejected: "hors des pays de la zone" });
    expect(readStructure(found({ tourism: "hotel" }), TODAY)).toEqual({ rejected: "autre nature" });
  });
});

describe("services", () => {
  const SERVICES = ["douche", "toilettes", "chauffage", "matelas", "repas", "electricite", "fauteuil"];
  const services = (tags: Record<string, string>) =>
    Object.fromEntries(read({ tourism: "alpine_hut", ...tags }).claims.filter((c) => SERVICES.includes(c.field)).map((c) => [c.field, c.value]));

  it.each([
    [{ shower: "yes" }, { douche: "oui" }],
    [{ shower: "cold" }, { douche: "oui" }],
    [{ shower: "no" }, { douche: "non" }],
    [{ toilets: "yes" }, { toilettes: "oui" }],
    [{ toilets: "no" }, { toilettes: "non" }],
    [{ fireplace: "yes" }, { chauffage: "oui" }],
    [{ fireplace: "stove" }, { chauffage: "oui" }],
    [{ fireplace: "no", stove: "wood" }, { chauffage: "oui" }],
    [{ fireplace: "no", stove: "no" }, { chauffage: "non" }],
    [{ mattress: "8" }, { matelas: "oui" }],
    [{ mattress: "no" }, { matelas: "non" }],
    [{ food: "prepared_meals" }, { repas: "oui" }],
    [{ food: "no" }, { repas: "non" }],
    [{ power_supply: "yes" }, { electricite: "oui" }],
    [{ power_supply: "no" }, { electricite: "non" }],
    [{ power_supply: "no", electricity: "solar" }, { electricite: "oui" }],
    [{ wheelchair: "yes" }, { fauteuil: "oui" }],
    [{ wheelchair: "no" }, { fauteuil: "non" }],
  ] as [Record<string, string>, Record<string, string>][])("%o", (tags, expected) => {
    expect(services(tags)).toEqual(expected);
  });

  it.each([
    { shower: "fee" }, { toilets: "separate" }, { fireplace: "no" }, { stove: "no" }, { stove: "gas" }, { fireplace: "external" },
    { kitchen: "yes" }, { cuisine: "regional" }, { wheelchair: "limited" }, { mattress: "0" }, {},
  ] as Record<string, string>[])("%o ne dit rien : inconnu, jamais « non »", (tags) => {
    expect(services(tags)).toEqual({});
  });

  it("la date de vérification suit la balise lue ; la durée est de 730 jours", () => {
    const [claim] = read({ tourism: "alpine_hut", stove: "yes", "check_date:stove": "2026-08-01" }).claims;
    expect(claim).toMatchObject({ field: "chauffage", confirmedOn: "2026-08-01", level: "importe", validDays: null });
    expect(VALID_DAYS.chauffage).toBe(730);
  });
});
