import { describe, expect, it } from "vitest";
import { matchOsmHut, openingQuery, parseOsmHuts, readOpeningHours, type OsmHut } from "@/features/refuges/logique/opening";

/** Lieux inventés. 0,001° de latitude vaut environ 111 m. */
const hut = { name: "Refuge de l'Aiguille Fictive", kind: "Refuge gardé", lat: 45, lng: 6 };
const osm = (id: number, metres: number, name: string | null, over: Partial<OsmHut> = {}): OsmHut => ({
  id, type: "node", tourism: "alpine_hut", name, lat: 45 + metres / 111_195, lng: 6, modified: "2025-03-02",
  openingHours: null, reservation: null, website: null, reservationUrl: null, ...over,
});

describe("demande à Overpass", () => {
  it("cherche les deux types autour du point, à 300 m, avec la date des objets", () => {
    const query = openingQuery({ lat: 45.123456, lng: 6.9 });
    expect(query).toContain('nwr(around:300,45.12346,6.9)["tourism"~"^(alpine_hut|wilderness_hut)$"]');
    expect(query).toContain("[out:json][timeout:25]");
    expect(query).toContain("out meta center;");
  });
});

describe("lecture de la réponse", () => {
  const element = {
    type: "way", id: 7, center: { lat: 45, lon: 6 }, timestamp: "2024-11-05T10:00:00Z",
    tags: { tourism: "alpine_hut", name: "Refuge Fictif", opening_hours: "Jun-Sep", reservation: "required", website: "https://refuge.example/", "reservation:website": "https://reservation.example/x" },
  };
  it("lit les faits d'un objet, centre d'un chemin compris", () => {
    expect(parseOsmHuts({ elements: [element] })).toEqual([{
      id: 7, type: "way", tourism: "alpine_hut", name: "Refuge Fictif", lat: 45, lng: 6, modified: "2024-11-05",
      openingHours: "Jun-Sep", reservation: "required", website: "https://refuge.example/", reservationUrl: "https://reservation.example/x",
    }]);
  });
  it("ne propose que des liens https, et se rabat sur contact:website", () => {
    const read = (tags: Record<string, string>) => parseOsmHuts({ elements: [{ ...element, tags: { tourism: "alpine_hut", ...tags } }] })![0];
    expect(read({ website: "http://refuge.example/" }).website).toBeNull();
    expect(read({ website: "javascript:alert(1)" }).website).toBeNull();
    expect(read({ website: "https://a:b@refuge.example/" }).website).toBeNull();
    expect(read({ website: "http://refuge.example/", "contact:website": "https://contact.example/" }).website).toBe("https://contact.example/");
    expect(read({ "reservation:website": "www.sans-protocole.example" }).reservationUrl).toBeNull();
    expect(read({ "website:reservation": "https://resa.example/" }).reservationUrl).toBe("https://resa.example/");
    expect(read({ reservation: "members_only" }).reservation).toBe("members_only");
    expect(read({ reservation: "yes" }).reservation).toBe("yes");
  });
  it("distingue une réponse illisible ou un délai dépassé d'une zone sans objet", () => {
    expect(parseOsmHuts({ elements: [] })).toEqual([]);
    expect(parseOsmHuts({})).toBeNull();
    expect(parseOsmHuts({ elements: [], remark: "runtime error: Query timed out" })).toBeNull();
    // Une réponse tronquée pourrait cacher un second candidat.
    expect(parseOsmHuts({ elements: [element], remark: "runtime error: out of memory" })).toBeNull();
  });
});

describe("rapprochement prudent", () => {
  it("prend le seul objet à 150 m ou moins, pas au-delà", () => {
    expect(matchOsmHut(hut, [osm(1, 140, "Autre nom")])?.id).toBe(1);
    expect(matchOsmHut(hut, [osm(1, 160, "Autre nom")])).toBeNull();
    expect(matchOsmHut(hut, [])).toBeNull();
  });
  it("accepte un nom concordant jusqu'à 300 m, accents et mots courants écartés", () => {
    expect(matchOsmHut(hut, [osm(1, 290, "Refuge de l’Aiguille fictive")])?.id).toBe(1);
    expect(matchOsmHut({ ...hut, name: "Cabane Écrêtée" }, [osm(1, 250, "Refuge de l'Ecretee")])?.id).toBe(1);
    expect(matchOsmHut(hut, [osm(1, 310, "Refuge de l'Aiguille Fictive")])).toBeNull();
  });
  it("préfère le nom à la distance", () => {
    expect(matchOsmHut(hut, [osm(1, 20, "Local voisin"), osm(2, 200, "Aiguille Fictive")])?.id).toBe(2);
  });
  it("ne rapproche rien en cas de doute", () => {
    expect(matchOsmHut(hut, [osm(1, 20, "Un"), osm(2, 90, "Deux")])).toBeNull();
    expect(matchOsmHut(hut, [osm(1, 20, "Aiguille Fictive"), osm(2, 90, "Refuge Aiguille Fictive")])).toBeNull();
    // Un abri d'hiver n'a pas le même nom que le refuge.
    expect(matchOsmHut(hut, [osm(1, 200, "Abri de l'Aiguille Fictive")])).toBeNull();
    // Un nom fait de mots courants ne concorde avec rien.
    expect(matchOsmHut({ ...hut, name: "Le Refuge" }, [osm(1, 200, "Refuge")])).toBeNull();
  });
  it("le nom ne suffit pas entre deux natures différentes", () => {
    const cabin = { ...hut, name: "Cabane de la Balme", kind: "Cabane non gardée" };
    expect(matchOsmHut(cabin, [osm(1, 280, "Refuge de la Balme")])).toBeNull();
    expect(matchOsmHut(cabin, [osm(1, 280, "Chalet de la Balme")])).toBeNull();
    expect(matchOsmHut(cabin, [osm(1, 280, "Refuge de la Balme"), osm(2, 200, "Balme", { tourism: "wilderness_hut" })])?.id).toBe(2);
    expect(matchOsmHut({ ...hut, kind: "Abri naturel" }, [osm(1, 20, "Aiguille Fictive")])).toBeNull();
  });
  it("sans nom concordant, la seule proximité demande un type compatible", () => {
    const near = [osm(1, 30, "Autre nom")];
    expect(matchOsmHut({ ...hut, kind: "Abri naturel" }, near)).toBeNull();
    expect(matchOsmHut({ ...hut, kind: "Cabane non gardée" }, near)).toBeNull();
    expect(matchOsmHut({ ...hut, kind: "Cabane non gardée" }, [osm(1, 30, null, { tourism: "wilderness_hut" })])?.id).toBe(1);
    expect(matchOsmHut({ ...hut, kind: "Gîte d'étape" }, near)?.id).toBe(1);
  });
});

describe("période déclarée", () => {
  it.each([
    ["Jun-Sep", "de juin à septembre"],
    ["Dec-Apr", "de décembre à avril"],
    ["Jun 15-Sep 15", "du 15 juin au 15 septembre"],
    ["Jun 01-30", "du 1er au 30 juin"],
    ["Mar 15-May 15, Jun 15-Sep 20", "du 15 mars au 15 mai ; du 15 juin au 20 septembre"],
    ["Feb-Apr; Jun-Sep", "de février à avril ; de juin à septembre"],
    ["Jun-Sep 00:00-24:00", "de juin à septembre"],
    ["Jun-Sep: 00:00-24:00", "de juin à septembre"],
    ["24/7", "toute l’année, à toute heure"],
  ])("rend « %s » en français", (raw, expected) => {
    expect(readOpeningHours(raw)).toBe(expected);
  });
  it.each(["Jun-Sep; Aug off", "Mo-Su 08:00-19:00", "Jun-Sep 08:00-19:00", "Jun 31-Sep 15", "Jun 30-15", "2026 Jun-Sep", "\"sur réservation\"", "mid Jun-Sep", "Jun-Sep || \"sur demande\"", ""])(
    "laisse « %s » au texte d'origine", (raw) => {
      expect(readOpeningHours(raw)).toBeNull();
    });
});
