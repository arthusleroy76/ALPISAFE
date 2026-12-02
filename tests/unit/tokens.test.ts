import { describe, expect, it } from "vitest";
import { contrastRatio } from "@/design/contrast";
import { ACTIVE_DIRECTION, directions, nightCss, nightPalette, styleVars, themeCss } from "@/design/tokens";

const themes = directions.flatMap((d) => (["light", "dark"] as const).map((mode) => [`${d.id} ${mode}`, d[mode]] as const));

describe("contrastRatio", () => {
  it("mesure le contraste WCAG entre deux couleurs", () => {
    expect(contrastRatio("#000000", "#ffffff")).toBeCloseTo(21, 1);
    expect(contrastRatio("#ffffff", "#ffffff")).toBeCloseTo(1, 5);
  });
});

describe("directions visuelles", () => {
  it("en propose trois, dont une active", () => {
    expect(directions).toHaveLength(3);
    expect(directions.map((d) => d.id)).toContain(ACTIVE_DIRECTION);
  });

  it.each(themes)("%s : texte lisible en plein soleil", (_name, p) => {
    for (const background of [p.bg, p.surface]) expect(contrastRatio(p.ink, background)).toBeGreaterThanOrEqual(7);
    for (const background of [p.bg, p.surface, p.surfaceAlt]) {
      for (const color of [p.inkMuted, p.accent, p.info, p.warn, p.danger]) expect(contrastRatio(color, background)).toBeGreaterThanOrEqual(4.5);
    }
    expect(contrastRatio(p.accentInk, p.accent)).toBeGreaterThanOrEqual(4.5);
    expect(contrastRatio(p.ink, p.accentSoft)).toBeGreaterThanOrEqual(4.5);
  });

  it.each(themes)("%s : les crans de cotation, un seul bleu qui se renforce, hors des couleurs d'avalanche", (_name, p) => {
    expect(p.grades).toHaveLength(7);
    for (const background of [p.bg, p.surface]) {
      const contrasts = p.grades.map((color) => contrastRatio(color, background));
      for (const contrast of contrasts) expect(contrast).toBeGreaterThanOrEqual(3);
      expect(contrasts).toEqual([...contrasts].sort((a, b) => a - b));
    }
    for (const color of p.grades) {
      const [r, g, b] = [1, 3, 5].map((i) => parseInt(color.slice(i, i + 2), 16));
      expect(b).toBeGreaterThan(r + 20);
      expect(b).toBeGreaterThan(g);
      expect([p.trace, p.danger, p.warn]).not.toContain(color);
    }
  });

  it.each(themes)("%s : la trace et les noms ressortent sur la carte", (_name, p) => {
    for (const ground of [p.map.land, p.map.wood, p.map.rock, p.map.glacier, p.map.water]) {
      expect(contrastRatio(p.trace, ground)).toBeGreaterThanOrEqual(3);
    }
    expect(contrastRatio(p.map.label, p.map.labelHalo)).toBeGreaterThanOrEqual(7);
    expect(contrastRatio(p.trace, p.traceCasing)).toBeGreaterThanOrEqual(3);
  });

  it.each(themes)("%s : le fil rouge de l'accueil se voit et reste distinct de la trace et du danger", (_name, p) => {
    for (const ground of [p.bg, p.surface, p.map.land, p.map.horizon]) {
      expect(contrastRatio(p.thread, ground)).toBeGreaterThanOrEqual(3);
    }
    const [r, g, b] = [1, 3, 5].map((i) => parseInt(p.thread.slice(i, i + 2), 16));
    expect(r).toBeGreaterThan(g + 80);
    expect(r).toBeGreaterThan(b + 60);
    expect([p.trace, p.danger, p.accent]).not.toContain(p.thread);
  });

  it.each(directions.map((d) => d.id))("%s de nuit : accueil sur fond noir, texte et fil bien visibles", (id) => {
    const night = nightPalette(id);
    expect(night.bg).toBe("#000000");
    for (const ground of [night.bg, night.surface]) {
      expect(contrastRatio(night.ink, ground)).toBeGreaterThanOrEqual(15);
      expect(contrastRatio(night.inkMuted, ground)).toBeGreaterThanOrEqual(7);
      for (const color of [night.accent, night.info, night.thread]) expect(contrastRatio(color, ground)).toBeGreaterThanOrEqual(4.5);
    }
    expect(nightCss(id)).toContain(":root:root:has([data-nuit]){");
    expect(nightCss(id)).toContain("--as-bg:#000000;");
    expect(nightCss(id)).toContain("color-scheme:dark");
  });

  it("génère les variables CSS claires, sombres et forcées", () => {
    const css = themeCss(ACTIVE_DIRECTION);
    expect(css).toContain("--as-bg:");
    expect(css).toContain("--as-thread:");
    expect(css).toContain("prefers-color-scheme: dark");
    expect(css).toContain('[data-theme="dark"]');
  });

  it("pose une carte « papier » claire sur le fond sombre, avec la palette du jour", () => {
    const css = themeCss(ACTIVE_DIRECTION);
    const paper = css.split("\n").find((line) => line.startsWith(".paper{"));
    expect(paper).toContain("--as-bg:");
    expect(paper).toContain(`--as-ink:${directions.find((d) => d.id === ACTIVE_DIRECTION)!.light.ink};`);
    const { dark, light } = directions.find((d) => d.id === ACTIVE_DIRECTION)!;
    // Le papier sert à lire : texte et accent y restent lisibles même quand le thème du site est sombre.
    expect(contrastRatio(light.ink, light.surface)).toBeGreaterThanOrEqual(7);
    expect(contrastRatio(dark.ink, dark.bg)).toBeGreaterThanOrEqual(7);
  });

  it("la sauge n'est qu'un signal : l'accent reste vert, ni du danger, ni de l'alerte, ni de la trace", () => {
    const { dark, light } = directions.find((d) => d.id === ACTIVE_DIRECTION)!;
    for (const p of [light, dark]) {
      const [r, g, b] = [1, 3, 5].map((i) => parseInt(p.accent.slice(i, i + 2), 16));
      expect(g).toBeGreaterThan(r - 5);
      expect(g).toBeGreaterThan(b);
      expect([p.warn, p.danger, p.trace, p.thread]).not.toContain(p.accent);
    }
  });

  it("expose les mêmes variables en style en ligne", () => {
    const vars = styleVars(directions[1], "dark");
    expect(vars["--as-bg"]).toBe(directions[1].dark.bg);
    expect(vars["--as-font-display"]).toContain("Barlow Condensed");
  });
});
