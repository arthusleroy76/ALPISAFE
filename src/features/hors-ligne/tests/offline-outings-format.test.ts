import { describe, expect, it } from "vitest";
import { formatSavedAt } from "@/features/hors-ligne/composants/OfflineOutings";

const when = new Intl.DateTimeFormat("fr-FR", { dateStyle: "short", timeStyle: "short" });

describe("date d'enregistrement affichée hors ligne", () => {
  it("formate une date valide", () => {
    expect(formatSavedAt("2026-12-10T08:00:00.000Z", when)).toBe(when.format(new Date("2026-12-10T08:00:00.000Z")));
  });
  it("dit « date inconnue » plutôt que de planter sur une date illisible", () => {
    expect(formatSavedAt("pas-une-date", when)).toBe("date inconnue");
    expect(formatSavedAt("", when)).toBe("date inconnue");
  });
});
