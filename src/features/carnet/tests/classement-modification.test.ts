import { describe, expect, it } from "vitest";
import { byModified } from "@/features/carnet/logique/classement";
import { startAgain } from "@/features/carnet/logique/repartir";
import { sortie } from "./sorties";

describe("la liste des préparations", () => {
  it("met la dernière modification en tête, pas la dernière ouverture", () => {
    const list = [
      { ...sortie("ancienne"), savedAt: "2026-12-01T10:00:00.000Z" },
      { ...sortie("ouverte"), savedAt: "2026-12-20T10:00:00.000Z", editedAt: "2026-11-01T10:00:00.000Z" },
      { ...sortie("modifiee"), savedAt: "2026-12-10T10:00:00.000Z", editedAt: "2026-12-10T10:00:00.000Z" },
    ];
    expect(byModified(list).map((item) => item.id)).toEqual(["modifiee", "ancienne", "ouverte"]);
  });

  it("repartir d'une sortie donne un brouillon neuf", () => {
    const again = startAgain({ ...sortie("a"), editedAt: "2026-11-01T10:00:00.000Z", recordedAt: "2026-11-01T10:00:00.000Z" }, "b", new Date("2026-12-30T10:00:00Z"));
    expect(again.recordedAt).toBeUndefined();
    expect(again.editedAt).toBeUndefined();
  });
});
