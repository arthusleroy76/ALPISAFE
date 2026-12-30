import { describe, expect, it } from "vitest";
import { chooseHut, newDraft, withContent } from "@/features/preparation-sorties/logique/parcours/draft";
import { readPrep, stepContent } from "@/features/preparation-sorties/logique/parcours/prep";

const ID = "r000000000001";
const place = { kind: "lieu", name: "Lieu fictif", where: "", lat: 45, lng: 6, zoom: 12, source: "ign", url: null } as never;
const draft = () => newDraft(place, new Date("2026-12-30T08:00:00Z"), "s1");
const asked = (hut: string, id?: string) => withContent(chooseHut(draft(), hut, id), "organisation", { prep: { night: { ...chooseHut(draft(), hut, id).prep!.night, booking: "demandee" } } });

describe("refuge de la nuit et identifiant de fiche", () => {
  it("se relit s'il est bien formé, sinon il est ignoré", () => {
    const night = { planned: true, hut: "Refuge fictif", booking: "a-faire", bookedFor: "", bookedHut: "" };
    expect(readPrep({ night: { ...night, hutId: ID } })!.night.hutId).toBe(ID);
    expect(readPrep({ night: { ...night, hutId: "n'importe quoi" } })!.night).not.toHaveProperty("hutId");
    // Une sortie d'avant : le même objet qu'avant, sans champ en plus.
    expect(readPrep({ night })!.night).toEqual(night);
  });

  it("ne change pas l'empreinte d'une sortie sans identifiant", () => {
    const before = withContent(draft(), "organisation", { prep: { night: { ...draft().prep!.night, planned: true, hut: "Refuge fictif" } } });
    expect(stepContent(before, "organisation")).toHaveLength(7);
    expect(stepContent(chooseHut(draft(), "Refuge fictif", ID), "organisation")).toContain(ID);
  });

  it("note la fiche choisie, l'ajoute au même nom sans toucher à la demande, et la change pour un homonyme", () => {
    expect(chooseHut(draft(), "Refuge fictif", ID).prep!.night).toMatchObject({ hut: "Refuge fictif", hutId: ID });
    expect(chooseHut(asked("Refuge fictif"), "Refuge fictif", ID).prep!.night).toMatchObject({ booking: "demandee", hutId: ID });
    expect(chooseHut(asked("Refuge fictif", ID), "Refuge fictif", "r000000000002").prep!.night).toMatchObject({ booking: "a-faire", hutId: "r000000000002" });
    expect(chooseHut(asked("Refuge fictif", ID), "Refuge fictif").prep!.night).toMatchObject({ booking: "demandee", hutId: ID });
    expect(chooseHut(asked("Refuge fictif", ID), "Autre refuge").prep!.night).not.toHaveProperty("hutId");
  });

  it("« Non » garde le refuge saisi", () => {
    const chosen = chooseHut(draft(), "Refuge fictif", ID);
    const no = withContent(chosen, "organisation", { prep: { night: { ...chosen.prep!.night, planned: false } } });
    expect(no.prep!.night).toMatchObject({ planned: false, hut: "Refuge fictif", hutId: ID });
  });
});
