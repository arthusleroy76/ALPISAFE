import { describe, expect, it } from "vitest";
import { fitMargin, visiblePadding } from "@/domain/map/frame";

const screen = { left: 0, top: 0, right: 1280, bottom: 800 };
const header = { left: 0, top: 0, right: 1280, bottom: 56 };

describe("partie visible d'une carte posée à même la page", () => {
  it("panneau à gauche : la marge couvre le panneau et l'en-tête", () => {
    const panel = { left: 0, top: 56, right: 400, bottom: 800 };
    expect(visiblePadding(screen, header, panel)).toEqual({ top: 56, right: 0, bottom: 0, left: 400 });
  });

  it("panneau inférieur : la marge est en bas", () => {
    const phone = { left: 0, top: 0, right: 412, bottom: 840 };
    const sheet = { left: 0, top: 437, right: 412, bottom: 840 };
    expect(visiblePadding(phone, { ...header, right: 412 }, sheet)).toEqual({ top: 56, right: 0, bottom: 403, left: 0 });
  });

  it("panneau masqué ou absent : seul l'en-tête compte", () => {
    const hidden = { left: 0, top: 0, right: 0, bottom: 0 };
    expect(visiblePadding(screen, header, hidden)).toEqual({ top: 56, right: 0, bottom: 0, left: 0 });
    expect(visiblePadding(screen, null, null)).toEqual({ top: 0, right: 0, bottom: 0, left: 0 });
  });

  it("garde toujours une bande visible, même panneau presque plein écran", () => {
    const phone = { left: 0, top: 0, right: 412, bottom: 600 };
    const sheet = { left: 0, top: 60, right: 412, bottom: 600 };
    const padding = visiblePadding(phone, { ...header, right: 412 }, sheet);
    expect(600 - padding.top - padding.bottom).toBeGreaterThanOrEqual(96);
  });

  it("la marge de cadrage se resserre quand la partie visible est petite", () => {
    const none = { top: 0, right: 0, bottom: 0, left: 0 };
    expect(fitMargin({ width: 1280, height: 800 }, none)).toBe(56);
    expect(fitMargin({ width: 412, height: 600 }, { ...none, top: 56, bottom: 448 })).toBe(24);
  });
});
