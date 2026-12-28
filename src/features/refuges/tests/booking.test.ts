import { describe, expect, it } from "vitest";
import { bookingLink } from "@/features/refuges/logique/booking";
import { claim, structure, TODAY } from "./fixtures-catalogue";

const site = (value: string) => claim({ field: "site", value });
const operator = (value: string) => claim({ field: "exploitant", value });
const linkOf = (part: Parameters<typeof structure>[0]) => bookingLink(structure(part), TODAY);

describe("lien de réservation d'un refuge", () => {
  it("préfère l'adresse de réservation propre au refuge, quel que soit le pays", () => {
    const own = "https://www.hut-reservation.org/reservation/book-hut/1/wizard";
    expect(linkOf({ countries: ["CH"], category: "cabane", claims: [claim({ field: "siteReservation", value: own })] }))
      .toEqual({ tool: "refuge", url: own });
  });

  it("écarte une adresse de réservation qui n'est pas en https", () => {
    expect(linkOf({ claims: [claim({ field: "siteReservation", value: "http://exemple.fr/resa" })] })).toBeNull();
  });

  it("mène à la page de réservation d'un site FFCAM dont la page a été vue répondre", () => {
    expect(linkOf({ claims: [site("https://refugedesecrins.ffcam.fr/home.html")] }))
      .toEqual({ tool: "site", url: "https://refugedesecrins.ffcam.fr/reservation.html" });
  });

  it("mène au site tel que le catalogue le donne quand sa page de réservation n'a pas été contrôlée", () => {
    const home = "https://refugealbert1er.ffcam.fr/";
    expect(linkOf({ claims: [site(home)] })).toEqual({ tool: "home", url: home });
  });

  it.each([
    ["un site de club", "https://chalon-sur-saone.ffcam.fr/refuges-geres-par-le-club.html", "refuge"],
    ["un site commun à plusieurs refuges", "https://montblanc.ffcam.fr/refuge-home-2.html", "refuge"],
    ["une cabane", "https://refugevallot.ffcam.fr/", "cabane"],
    ["un domaine qui imite la FFCAM", "https://refugex.ffcam.fr.exemple.org/", "refuge"],
  ] as const)("ne déduit rien de %s", (_, value, category) => {
    expect(linkOf({ category, claims: [site(value)] })).toBeNull();
  });

  it.each(["AT", "DE", "CH"])("renvoie au Bettencheck pour un refuge en %s", (country) => {
    expect(linkOf({ countries: [country] })).toEqual({ tool: "bettencheck", url: "https://caa.alpenverein.at/service/bettencheck.html" });
  });

  it("renvoie au Bettencheck en Italie seulement pour l'Alpenverein Südtirol", () => {
    expect(linkOf({ countries: ["IT"], claims: [operator("Alpenverein Südtirol (AVS)")] })?.tool).toBe("bettencheck");
    expect(linkOf({ countries: ["IT"], claims: [operator("Club alpin italien (CAI)")] })).toBeNull();
  });

  it("renvoie à refusonline dans les Pyrénées catalanes et à Entrepyr ailleurs dans les Pyrénées", () => {
    expect(linkOf({ countries: ["ES"], region: "Catalogne", lat: 42.6, lng: 1.0 })).toEqual({ tool: "refusonline", url: "https://refusonline.com/" });
    expect(linkOf({ countries: ["ES"], region: "Aragon", lat: 42.65, lng: -0.3 })).toEqual({ tool: "entrepyr", url: "https://entrepyr.eu/" });
    expect(linkOf({ countries: ["FR"], lat: 42.8, lng: -0.1 })?.tool).toBe("entrepyr");
  });

  it("ne propose pas d'outil commun hors des Pyrénées en France, ni en Slovénie", () => {
    expect(linkOf({ countries: ["FR"] })).toBeNull();
    expect(linkOf({ countries: ["SI"] })).toBeNull();
  });

  it.each(["cabane", "abri", "bivouac", "autre"] as const)("ne propose pas d'outil commun pour : %s", (category) => {
    expect(linkOf({ countries: ["AT"], category })).toBeNull();
  });

  it("ne propose ni page FFCAM ni outil quand la source dit qu'on ne réserve pas", () => {
    const no = claim({ field: "reservationPossible", value: "non" });
    expect(linkOf({ countries: ["AT"], claims: [no] })).toBeNull();
    expect(linkOf({ claims: [no, site("https://refugedesecrins.ffcam.fr/")] })).toBeNull();
  });

  it("ne propose rien pour un lieu que la source ne donne plus", () => {
    expect(linkOf({ countries: ["AT"], missingSince: "2026-12-01" })).toBeNull();
  });
});
