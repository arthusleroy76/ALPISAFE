import { EMPTY_DETAILS } from "@/features/preparation-sorties/logique/sortie/details";
import { describe, expect, it } from "vitest";
import { describeChecks, describeProgress, keepChecks, removePerson, PIECES, readChecks, setState, type Checks } from "@/features/preparation-sorties/logique/sortie/party-check";

const checks: Checks = { Sam: { dva: "declare", sonde: "non-fait" } };

describe("déclarations par participant", () => {
  it("propose le DVA, la pelle et la sonde", () => {
    expect(PIECES.map((piece) => piece.id)).toEqual(["dva", "pelle", "sonde"]);
  });

  it("note un état sans toucher aux autres, et efface avec null", () => {
    expect(setState(checks, "Sam", "pelle", "declare")).toEqual({ Sam: { dva: "declare", sonde: "non-fait", pelle: "declare" } });
    expect(setState(checks, "Alix", "dva", "non-fait")).toEqual({ ...checks, Alix: { dva: "non-fait" } });
    expect(setState(checks, "Sam", "dva", null)).toEqual({ Sam: { sonde: "non-fait" } });
    expect(setState({ Sam: { dva: "declare" } }, "Sam", "dva", null)).toEqual({});
  });

  it("rend le même objet quand rien ne change", () => {
    expect(setState(checks, "Sam", "dva", "declare")).toBe(checks);
    expect(setState(checks, "Alix", "pelle", null)).toBe(checks);
  });

  it("garde seulement les personnes encore présentes", () => {
    expect(keepChecks({ ...checks, Alix: { dva: "declare" } }, ["Sam"])).toEqual(checks);
    expect(keepChecks(checks, ["Sam"])).toBe(checks);
  });

  it("relit des données abîmées : un état faux redevient non renseigné, un inconnu disparaît", () => {
    expect(readChecks("?", ["Sam"])).toEqual({});
    expect(readChecks(null, ["Sam"])).toEqual({});
    expect(readChecks({ Sam: { dva: "declare", pelle: "oui", sonde: 3, radio: "declare" }, Inconnu: { dva: "declare" }, Alix: "x" }, ["Sam", "Alix"])).toEqual({ Sam: { dva: "declare" } });
  });

  it("écrit chaque pièce, l'absence valant non renseigné", () => {
    expect(describeChecks(checks.Sam)).toBe("DVA : déclaré, pelle : non renseignée, sonde : non faite");
    expect(describeChecks(undefined)).toBe("DVA : non renseigné, pelle : non renseignée, sonde : non renseignée");
  });

  it("compte ce qui est renseigné pour une personne, sans conclure", () => {
    expect(describeProgress(undefined)).toBe("0 sur 3 renseigné");
    expect(describeProgress(checks.Sam)).toBe("2 sur 3 renseignés");
    expect(describeProgress({ dva: "non-fait" })).toBe("1 sur 3 renseigné");
    expect(describeProgress({ dva: "declare", pelle: "declare", sonde: "declare" })).not.toMatch(/prêt|sûr|complet|ok/i);
  });
});

describe("retirer une personne", () => {
  const details = { ...EMPTY_DETAILS, participants: ["Sam", "Alix"], checks: { Sam: { dva: "declare" as const }, Alix: { pelle: "non-fait" as const } } };

  it("retire aussi ce qu'elle avait déclaré, et garde le reste", () => {
    expect(removePerson(details, "Sam")).toEqual({ ...details, participants: ["Alix"], checks: { Alix: { pelle: "non-fait" } } });
  });
});
