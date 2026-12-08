import { describe, expect, it } from "vitest";
import { contrastRatio } from "@/design/contrast";
import * as tokens from "@/design/tokens";
import { ACTIVE_DIRECTION, NAPPE, directions, nightCss, nightPalette, styleVars, themeCss } from "@/design/tokens";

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

  it("les pages de texte suivent le thème : plus de feuille sombre imposée ni de carte « papier »", () => {
    expect(themeCss(ACTIVE_DIRECTION)).not.toContain(".paper{");
    expect(tokens).not.toHaveProperty("pageCss");
  });

  it("une bande claire (`.clair`) peut se poser sur l'accueil de nuit, avec la palette claire", () => {
    const { light } = directions.find((d) => d.id === ACTIVE_DIRECTION)!;
    const band = themeCss(ACTIVE_DIRECTION).split("\n").find((line) => line.startsWith(".clair{"));
    expect(band).toContain(`--as-bg:${light.bg};`);
    expect(band).toContain(`--as-ink:${light.ink};`);
    expect(band).toContain("background:var(--as-bg)");
  });

  it("Glacier : fond blanc et encre noire, l'inverse en sombre, gris des aides lisibles", () => {
    const { dark, light } = directions.find((d) => d.id === ACTIVE_DIRECTION)!;
    expect([light.bg, light.surface, light.ink, light.inkMuted]).toEqual(["#ffffff", "#ffffff", "#000000", "#6d6d6d"]);
    expect([dark.bg, dark.ink, dark.inkMuted]).toEqual(["#000000", "#ffffff", "#9a9a9a"]);
  });

  it("l'accent est neutre : c'est l'encre, jamais une couleur qui dirait « ça va » ou « danger »", () => {
    const { dark, light } = directions.find((d) => d.id === ACTIVE_DIRECTION)!;
    for (const p of [light, dark]) {
      expect(p.accent).toBe(p.ink);
      expect(p.accentInk).toBe(p.bg);
      expect([p.warn, p.danger, p.trace, p.thread]).not.toContain(p.accent);
    }
  });

  it("Inter partout, sans monospace, angles vifs", () => {
    const active = directions.find((d) => d.id === ACTIVE_DIRECTION)!;
    for (const font of Object.values(active.fonts)) {
      expect(font).toMatch(/^"Inter Variable"/);
      expect(font).not.toMatch(/mono/i);
    }
    expect(active.radius).toBe("0px");
  });

  it("la nappe Glacier : trois teintes froides, ni vert, ni jaune, ni orange, ni rouge de l'échelle d'avalanche", () => {
    expect(NAPPE).toEqual({ glacier: "150 206 236", lilas: "196 182 242", profond: "72 96 178" });
    for (const color of Object.values(NAPPE)) {
      const [r, g, b] = color.split(" ").map(Number);
      expect(b).toBeGreaterThan(r);
      expect(b).toBeGreaterThan(g);
    }
    expect(themeCss(ACTIVE_DIRECTION)).toContain("--as-nappe-1:150 206 236;");
  });

  it("expose les mêmes variables en style en ligne", () => {
    const vars = styleVars(directions[1], "dark");
    expect(vars["--as-bg"]).toBe(directions[1].dark.bg);
    expect(vars["--as-font-display"]).toContain("Barlow Condensed");
  });
});
