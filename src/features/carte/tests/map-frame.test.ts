import { describe, expect, it } from "vitest";
import { fitMargin, fitPadding, visiblePadding } from "@/features/carte/logique/frame";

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

describe("cadrage d'une trace : elle évite ce qui est posé sur la carte", () => {
  // Petit téléphone 320 × 568 : en-tête jusqu'à 92, panneau à partir de 295 (mesuré sur le build).
  const phone = { left: 0, top: 0, right: 320, bottom: 568 };
  const covered = { top: 92, right: 0, bottom: 273, left: 0 };
  const switches = { left: 8, top: 100, right: 312, bottom: 148 };
  const centre = { left: 8, top: 186, right: 224, bottom: 206 };
  const scale = { left: 0, top: 207, right: 96, bottom: 239 };
  const sources = { left: 0, top: 231, right: 320, bottom: 295 };

  it("sans rien sur la carte, c'est la marge d'avant de chaque côté", () => {
    const margin = fitMargin({ width: 1280, height: 800 }, { top: 56, right: 0, bottom: 0, left: 400 });
    expect(fitPadding(screen, { top: 56, right: 0, bottom: 0, left: 400 }, [])).toEqual({ top: margin, right: margin, bottom: margin, left: margin });
  });

  it("les commandes du haut et les sources du bas repoussent la trace vers la bande libre", () => {
    const padding = fitPadding(phone, covered, [switches, centre, scale, sources]);
    const free = { top: 92 + padding.top, bottom: 295 - padding.bottom };
    expect(free.top).toBeGreaterThanOrEqual(148);
    expect(free.bottom).toBeLessThanOrEqual(186);
  });

  it("garde toujours une bande pour la trace, même si tout est couvert", () => {
    const full = { left: 0, top: 92, right: 320, bottom: 295 };
    const padding = fitPadding(phone, covered, [full]);
    expect(203 - padding.top - padding.bottom).toBeGreaterThanOrEqual(16);
    expect(320 - padding.left - padding.right).toBeGreaterThanOrEqual(16);
  });

  it("une colonne de boutons sur un côté repousse la trace de ce côté seulement", () => {
    const column = { left: 1220, top: 120, right: 1270, bottom: 400 };
    const padding = fitPadding(screen, { top: 56, right: 0, bottom: 0, left: 400 }, [column]);
    expect(padding.right).toBeGreaterThanOrEqual(1280 - 1220);
    expect(padding.top).toBe(padding.bottom);
  });

  it("ignore ce qui est masqué ou hors de la partie visible", () => {
    const hidden = { left: 0, top: 0, right: 0, bottom: 0 };
    const underPanel = { left: 0, top: 400, right: 320, bottom: 450 };
    const margin = fitMargin({ width: 320, height: 568 }, covered);
    expect(fitPadding(phone, covered, [hidden, underPanel])).toEqual({ top: margin, right: margin, bottom: margin, left: margin });
  });
});
