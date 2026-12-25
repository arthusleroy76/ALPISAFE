import { describe, expect, it } from "vitest";
import { checkTurnaround } from "@/features/preparation-sorties/logique/sortie/turnaround";

describe("heure de demi-tour", () => {
  it("signale quand le passage estimé atteint ou dépasse la limite", () => {
    expect(checkTurnaround("09:00", "07:00", 135)).toEqual({ status: "late" });
    expect(checkTurnaround("09:15", "07:00", 135)).toEqual({ status: "late" });
  });

  it("ne donne aucun feu vert quand l'estimation tombe avant", () => {
    expect(checkTurnaround("10:00", "07:00", 135)).toEqual({ status: "nothing" });
  });

  it("fonctionne pour un départ de nuit", () => {
    expect(checkTurnaround("02:00", "23:00", 120)).toEqual({ status: "nothing" });
    expect(checkTurnaround("02:00", "23:00", 200)).toEqual({ status: "late" });
  });

  it("signale une limite placée avant le départ", () => {
    expect(checkTurnaround("06:00", "07:00", 60)).toEqual({ status: "before-start" });
  });

  it("se tait sans heure, sans départ ou sans estimation", () => {
    expect(checkTurnaround("", "07:00", 60)).toEqual({ status: "nothing" });
    expect(checkTurnaround("09:00", "", 60)).toEqual({ status: "nothing" });
    expect(checkTurnaround("09:00", "07:00", null)).toEqual({ status: "nothing" });
  });
});
