import { describe, expect, it } from "vitest";
import { formatDistance, formatElapsed, formatElevation } from "@/shared/trace/format";

const norm = (s: string) => s.replace(/[  ]/g, " ");

describe("formats français", () => {
  it("affiche les distances en m puis en km", () => {
    expect(norm(formatDistance(0))).toBe("0 m");
    expect(norm(formatDistance(842.4))).toBe("842 m");
    expect(norm(formatDistance(12_449))).toBe("12,4 km");
  });
  it("affiche les altitudes arrondies, ou un tiret si elles manquent", () => {
    expect(norm(formatElevation(2148.6))).toBe("2 149 m");
    expect(formatElevation(null)).toBe("—");
  });
  it("affiche la durée écoulée à la minute près, sans l'arrondir à 5 minutes", () => {
    expect(formatElapsed(0)).toBe("0 min");
    expect(formatElapsed(47_000)).toBe("0 min");
    expect(formatElapsed(7 * 60_000)).toBe("7 min");
    expect(formatElapsed(65 * 60_000)).toBe("1 h 05");
    expect(formatElapsed(125 * 60_000)).toBe("2 h 05");
  });
});
