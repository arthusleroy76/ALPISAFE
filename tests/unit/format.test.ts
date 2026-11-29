import { describe, expect, it } from "vitest";
import { formatDistance, formatElevation } from "@/domain/track/format";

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
});
