import { describe, expect, it } from "vitest";
import { contrastRatio, toneCouples } from "@/ui/styles/contrast";
import * as tokens from "@/ui/styles/directions";
import { directions, nightCss, nightPalette, styleVars, themeCss } from "@/ui/styles/directions";
import { ACTIVE_DIRECTION, NAPPE, NAPPE_ACCUEIL } from "@/ui/styles/tokens";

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
    for (const background of [p.bg, p.surface]) expect(contrastRatio(p.icon, background)).toBeGreaterThanOrEqual(3);
  });

  it.each(themes)("%s : le bouton principal reste lisible et cerné", (_name, p) => {
    expect(contrastRatio(p.ctaInk, p.cta)).toBeGreaterThanOrEqual(4.5);
    for (const background of [p.bg, p.surface]) expect(contrastRatio(p.ctaLine, background)).toBeGreaterThanOrEqual(3);
    expect([...p.grades, p.info, p.warn, p.danger, p.trace, p.thread]).not.toContain(p.cta);
  });

  it.each(themes)("%s : les crans de cotation, un seul bleu ou un seul gris qui se renforce, hors des couleurs d'avalanche", (_name, p) => {
    expect(p.grades).toHaveLength(7);
    for (const background of [p.bg, p.surface]) {
      const contrasts = p.grades.map((color) => contrastRatio(color, background));
      for (const contrast of contrasts) expect(contrast).toBeGreaterThanOrEqual(3);
      expect(contrasts).toEqual([...contrasts].sort((a, b) => a - b));
    }
    for (const color of p.grades) {
      const [r, g, b] = [1, 3, 5].map((i) => parseInt(color.slice(i, i + 2), 16));
      if (r !== g || g !== b) {
        expect(b).toBeGreaterThan(r + 20);
        expect(b).toBeGreaterThan(g);
      }
      expect([p.trace, p.danger, p.warn]).not.toContain(color);
    }
  });

  it.each(themes)("%s : les teintes du danger, de 2 à 5, jamais vertes et cernées d’encre quand le fond les efface", (_name, p) => {
    expect(p.dangers).toHaveLength(4);
    for (const color of p.dangers) {
      const [r, g, b] = [1, 3, 5].map((i) => parseInt(color.slice(i, i + 2), 16));
      expect(r).toBeGreaterThan(g);
      expect(g).toBeGreaterThanOrEqual(0);
      expect(b).toBeLessThan(r);
      // Teinte visible seule, ou contour à l'encre (posé par le pictogramme) visible à sa place.
      expect(Math.max(contrastRatio(color, p.surface), contrastRatio(p.ink, p.surface))).toBeGreaterThanOrEqual(3);
    }
  });

  it.each(themes)("%s : orange, rouge et rouge sombre se voient sur la surface claire", (name, p) => {
    if (name.endsWith("light")) for (const color of p.dangers.slice(1)) expect(contrastRatio(color, p.surface)).toBeGreaterThanOrEqual(3);
  });

  it("expose les teintes du danger en variables", () => {
    for (const level of [2, 3, 4, 5]) expect(themeCss(ACTIVE_DIRECTION)).toContain(`--as-danger-${level}:`);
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

  it("Braise : l'interface tient dans la palette choisie, la braise ne va qu'aux icônes et traits fins", () => {
    const { dark, light } = directions.find((d) => d.id === ACTIVE_DIRECTION)!;
    const ember = "#cc6437";
    const neutrals = ["#0b0b0b", "#272a2a", "#484848", "#cecece", "#dfddd9", "#edebe7", "#ffffff"];
    // Seul ton ajouté : l'acier rend les alertes trop peu lisibles comme surface secondaire de nuit.
    const added = "#373a3a";
    for (const p of [light, dark]) {
      const ui = [p.bg, p.surface, p.surfaceAlt, p.ink, p.inkMuted, p.line, p.accent, p.accentInk, p.accentSoft, p.cta, p.ctaInk, p.ctaLine];
      expect(ui.filter((color) => !neutrals.includes(color) && color !== added)).toEqual([]);
      expect(p.icon).toBe(ember);
      expect([p.warn, p.danger, p.info, p.trace, p.thread, ...p.dangers, ...p.grades]).not.toContain(ember);
      const [low, mid, high] = [p.bg, p.surfaceAlt, p.surface].map((color) => contrastRatio(color, "#000000")).sort((x, y) => x - y);
      for (const step of [mid / low, high / mid]) expect(step, "les trois tons se distinguent à l'œil").toBeGreaterThanOrEqual(1.13);
    }
    expect([light.surface, dark.ink, dark.cta], "du blanc franc dans les deux thèmes").toEqual(["#ffffff", "#ffffff", "#ffffff"]);
  });

  it("l'accent des états ouverts n'est ni une alerte, ni le bouton principal, et la carte garde son encre", () => {
    const { dark, light } = directions.find((d) => d.id === ACTIVE_DIRECTION)!;
    for (const p of [light, dark]) expect([p.warn, p.danger, p.trace, p.thread, p.info, p.cta]).not.toContain(p.accent);
    expect([light.map.ink, light.map.inkMuted, dark.map.ink, dark.map.inkMuted]).toEqual(["#000000", "#6d6d6d", "#ffffff", "#9a9a9a"]);
  });

  it("l'accueil reste de nuit : sa palette et ses teintes, quel que soit le thème", () => {
    const night = nightCss(ACTIVE_DIRECTION);
    for (const value of "bg:#000000;ink:#f5f7f4;accent:#ffffff;thread:#ff4d5a;map-sky:#0b1622;nappe-3:72 96 178".split(";")) expect(night).toContain(`--as-${value};`);
    expect(themeCss(ACTIVE_DIRECTION), "plus de bande claire sur l'accueil").not.toContain(".clair{");
  });

  it("Inter partout, sans monospace, angles vifs", () => {
    const active = directions.find((d) => d.id === ACTIVE_DIRECTION)!;
    for (const font of Object.values(active.fonts)) {
      expect(font).toMatch(/^"Inter Variable"/);
      expect(font).not.toMatch(/mono/i);
    }
    expect(active.radius).toBe("0px");
  });

  it("la nappe : trois gris sur le site ; les trois teintes froides restent à l'accueil", () => {
    expect(NAPPE_ACCUEIL).toEqual({ glacier: "150 206 236", lilas: "196 182 242", profond: "72 96 178" });
    for (const color of Object.values(NAPPE_ACCUEIL)) {
      const [r, g, b] = color.split(" ").map(Number);
      expect(b).toBeGreaterThan(r);
      expect(b).toBeGreaterThan(g);
    }
    expect(themeCss(ACTIVE_DIRECTION).split("\n")[0]).toContain(`--as-nappe-1:${NAPPE.clair};`);
  });

  it("un avertissement, fond légèrement teinté d'orange, garde l'encre à 7:1 dans les deux thèmes", () => {
    for (const scheme of ["light", "dark"] as const) {
      const { surface, ink, warn } = tokens.getDirection(ACTIVE_DIRECTION)[scheme];
      const channel = (i: number) => Math.round(parseInt(warn.slice(i, i + 2), 16) * 0.1 + parseInt(surface.slice(i, i + 2), 16) * 0.9).toString(16).padStart(2, "0");
      const tint = `#${channel(1)}${channel(3)}${channel(5)}`;
      expect(contrastRatio(ink, tint), scheme).toBeGreaterThanOrEqual(7);
    }
  });

  it("expose les mêmes variables en style en ligne", () => {
    const vars = styleVars(directions[1], "dark");
    expect(vars["--as-bg"]).toBe(directions[1].dark.bg);
    expect(vars["--as-font-display"]).toContain("Barlow Condensed");
  });

  it.each(themes)("%s : les trois tons de bouton se lisent, à plat et en voile", (_name, p) => {
    for (const { nom, avant, fond, mini } of toneCouples(p)) expect(contrastRatio(avant, fond), nom).toBeGreaterThanOrEqual(mini);
  });

  it.each(themes)("%s : un ton de bouton n'est jamais une teinte de l'échelle d'avalanche ; le vert est vert, le rouge est rouge", (_name, p) => {
    for (const ton of ["danger", "valide", "moyen"] as const) {
      for (const color of Object.values(p.tons[ton])) expect(p.dangers).not.toContain(color);
      for (const key of ["fond", "texte"] as const) {
        const [r, g, b] = [1, 3, 5].map((i) => parseInt(p.tons[ton][key].slice(i, i + 2), 16));
        if (ton === "valide") expect(Math.min(g - r, g - b), key).toBeGreaterThan(0);
        else expect(Math.min(r - g, r - b), key).toBeGreaterThan(0);
      }
    }
  });

  it.each(themes)("%s : le rouge et l'orange des boutons ne se confondent pas", (_name, p) => {
    // Part de vert face au rouge : un orange en a nettement plus qu'un rouge, même éclairci.
    const vert = (color: string) => parseInt(color.slice(3, 5), 16) / parseInt(color.slice(1, 3), 16);
    for (const key of ["fond", "texte"] as const) expect(vert(p.tons.moyen[key]) - vert(p.tons.danger[key]), key).toBeGreaterThan(.08);
    for (const key of ["fond", "texte"] as const) {
      const bleu = (color: string) => parseInt(color.slice(5, 7), 16) / parseInt(color.slice(1, 3), 16);
      expect(vert(p.tons.moyen[key]) - bleu(p.tons.moyen[key]), key).toBeGreaterThan(.25);
    }
  });

  it.each(themes)("%s : un bouton rempli se détache de chacun des fonds de page, et son texte reste lisible", (_name, p) => {
    const couples = toneCouples(p);
    for (const page of ["bg", "surface", "surface-alt"]) {
      for (const nom of [`secondaire : fond contre ${page}`, `discret : fond contre ${page}`, `danger : voile contre ${page}`, `valide : voile contre ${page}`, `moyen : voile contre ${page}`]) {
        const couple = couples.find((c) => c.nom === nom)!;
        expect(couple?.mini, nom).toBe(1.13);
        expect(contrastRatio(couple.avant, couple.fond), nom).toBeGreaterThanOrEqual(1.13);
      }
      expect(couples.find((c) => c.nom === `secondaire : encre sur ${page}`)?.mini).toBe(4.5);
    }
  });

  it("expose les tons de bouton en variables", () => {
    for (const ton of ["danger", "valide", "moyen"]) {
      for (const key of ["fond", "encre", "texte"]) expect(themeCss(ACTIVE_DIRECTION)).toContain(`--as-ton-${ton}-${key}:`);
    }
  });
});
