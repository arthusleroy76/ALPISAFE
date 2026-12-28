import { describe, expect, it } from "vitest";
import { buildIcs } from "@/features/agenda/logique/ics";
import { programmeAgenda } from "@/features/programme/logique/agenda";
import type { Programme } from "@/features/programme/logique/programme";

const programme: Programme = {
  madeAt: 1_800_000_000_000, title: "Pointe fictive", status: "preparation",
  place: { name: "Vanoise", where: "France", lat: 45.38, lng: 6.83, source: "alpisafe", id: null },
  date: "2027-02-14", period: null, days: 1, start: "07:00", back: { day: "2027-02-14", time: "16:00" },
  contact: { name: "PRIVE-contact", phone: "0600000000" }, access: "PRIVE-acces", night: { hut: "PRIVE-refuge", booking: "confirmee", day: "" },
  triggers: "PRIVE-seuils", fallback: "PRIVE-repli", limit: "11:00", limitAt: "PRIVE-point", people: ["PRIVE-prenom"], kit: ["PRIVE-materiel"],
};

describe("événement d'agenda d'un programme reçu", () => {
  const event = programmeAgenda(programme, "2027-02-01", "https://a.example", true)!;
  it("porte date, départ, retour annoncé, lieu et les liens du jour, rien d'autre du programme", () => {
    expect(event).toMatchObject({ day: "2027-02-14", start: "07:00", end: { day: "2027-02-14", time: "16:00" }, location: "Vanoise, France", url: "https://a.example/fr/meteo" });
    const file = buildIcs({ ...event, reminders: [] }, new Date("2027-02-01T10:00:00Z")).replace(/\r\n /g, "");
    expect(file).not.toMatch(/PRIVE|0600000000|confirmee|#|\/fr\/programme/);
    expect(file).toContain("/fr/meteo/avalanche");
  });
  it("sans la météo sur le site, ne donne aucun lien", () => {
    const none = programmeAgenda(programme, "2027-02-01", "https://a.example", false)!;
    expect(none.url).toBe("");
    expect(buildIcs({ ...none, reminders: [] }, new Date())).not.toContain("URL:");
  });
  it("n'en fait pas sans date, pour une date passée, ni pour une sortie faite ou annulée", () => {
    expect(programmeAgenda({ ...programme, date: "" }, "2027-02-01", "", true)).toBeNull();
    expect(programmeAgenda(programme, "2027-03-01", "", true)).toBeNull();
    expect(programmeAgenda({ ...programme, status: "annulee" }, "2027-02-01", "", true)).toBeNull();
  });
});
