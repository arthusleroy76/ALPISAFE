/**
 * Source unique des choix visuels. Direction A (identifiant `releve`) validée le 29/11/2026, rhabillée plusieurs fois à la
 * demande de la personne, en dernier « Braise » (26/12/2026, voir `docs/design-system.md`). Changer `ACTIVE_DIRECTION`
 * suffit à rhabiller le site et la carte.
 */
export type MapColors = {
  land: string; wood: string; scrub: string; rock: string; glacier: string; glacierLine: string; water: string; waterLine: string;
  park: string; building: string; road: string; roadCasing: string; path: string; aerialway: string; boundary: string;
  contour: string; contourStrong: string; label: string;
  /** Traits neutres dessinés par AlpiSafe sur la carte (variante, tracé à la main, pistes, aperçu) : ils ne suivent pas l'encre de l'interface. */
  ink: string; inkMuted: string;
  labelHalo: string; shadow: string; highlight: string; sky: string; horizon: string;
};

export type Ton = "danger" | "valide" | "normal";
/**
 * Un ton de bouton : `fond` plein et `encre` posée dessus, `texte` lisible sur les fonds de page (contour, bouton discret),
 * `halo` pour la lueur intérieure au survol.
 */
export type CouleursTon = { fond: string; encre: string; texte: string; halo: string };

export type Palette = {
  /** Tons des boutons d'action (29/12/2026) : danger (action destructrice), validé (action faite), normal (braise). */
  tons: Record<Ton, CouleursTon>;
  bg: string; surface: string; surfaceAlt: string; ink: string; inkMuted: string; line: string;
  accent: string; accentInk: string; accentSoft: string;
  /** Icônes et grands éléments seulement : le contraste ne suffit pas à du petit texte. */
  icon: string;
  /** Bouton principal et quelques repères. `ctaLine` le cerne : la couleur du fond ne suffit pas à le voir. */
  cta: string; ctaInk: string; ctaLine: string;
  /** Couleurs réservées aux messages de vigilance, jamais aux traces. */
  info: string; warn: string; danger: string;
  /** Trace GPX : volontairement hors de l'échelle avalanche (vert, jaune, orange, rouge). */
  trace: string; traceCasing: string;
  /**
   * Cotations : une seule teinte qui se renforce avec la place du degré dans son échelle. Bleu ardoise (code B, validé
   * le 30/11/2026), en gris dans « Braise ». Jamais sur la carte ni sur la trace.
   */
  grades: readonly string[];
  /** Teintes de l'échelle européenne de danger, degrés 2 à 5 (le degré 1 reste à l'encre). Pour les bulletins seulement. */
  dangers: readonly string[];
  /** Fil rouge décoratif de l'accueil, et lui seul : jamais sur la carte ni les données, où le rouge signale un danger. */
  thread: string;
  map: MapColors;
};

export const GRADES_LIGHT = ["#5f80aa", "#4c709d", "#3c608d", "#2f507b", "#234169", "#173257", "#0c2243"] as const;
const GRADES_DARK = ["#5b7da8", "#6e91bd", "#83a5d0", "#98b9e0", "#aecbee", "#c6dcf8", "#e2eefe"] as const;

const GREYS_LIGHT = ["#757575", "#656565", "#555555", "#464646", "#373737", "#282828", "#161616"] as const;
const GREYS_DARK = ["#828282", "#959595", "#a8a8a8", "#bbbbbb", "#cecece", "#e1e1e1", "#f5f5f5"] as const;

/** La même échelle dans toutes les directions : c'est une donnée, pas un habillage. */
const DANGERS_LIGHT = ["#e8c000", "#c25400", "#c4161c", "#5c060a"] as const;
const DANGERS_DARK = ["#ffd93b", "#ff9431", "#ff5a4d", "#a80f1a"] as const;

/** Les mêmes dans toutes les directions. Aucune valeur n'est une teinte de l'échelle d'avalanche (test). */
const TONS_LIGHT: Record<Ton, CouleursTon> = {
  danger: { fond: "#b3261e", encre: "#ffffff", texte: "#8c1710", halo: "#8c1710" },
  valide: { fond: "#1f6b3a", encre: "#ffffff", texte: "#14532b", halo: "#14532b" },
  normal: { fond: "#cc6437", encre: "#0b0b0b", texte: "#7a3410", halo: "#e08055" },
};
const TONS_DARK: Record<Ton, CouleursTon> = {
  danger: { fond: "#f0665e", encre: "#0b0b0b", texte: "#ffaca6", halo: "#ff8a83" },
  valide: { fond: "#4fb072", encre: "#0b0b0b", texte: "#8edca8", halo: "#74c992" },
  normal: { fond: "#cc6437", encre: "#0b0b0b", texte: "#f7b090", halo: "#e58a62" },
};

/**
 * Nappe : un fond décoratif, une fois par page, jamais derrière une donnée ni dans une commande. Canaux RVB séparés par
 * des espaces, pour `rgb(var(--as-nappe-1) / .5)`. L'ordre est celui des variables `--as-nappe-1..3`.
 */
export const NAPPE = { clair: "255 255 255", moyen: "186 186 186", fonce: "120 120 120" } as const;
/** Celle de l'accueil, figée : trois teintes froides, loin de l'échelle d'avalanche. */
export const NAPPE_ACCUEIL = { glacier: "150 206 236", lilas: "196 182 242", profond: "72 96 178" } as const;

export type DirectionId = "releve" | "membrane" | "cairn";

export type Direction = {
  id: DirectionId;
  name: string;
  summary: string;
  fonts: { display: string; text: string; data: string };
  radius: string;
  headingTransform: "none" | "uppercase";
  light: Palette;
  dark: Palette;
  /** Palettes propres à l'accueil, quand elles ne suivent pas celles du site. */
  home?: { light: Palette; dark: Palette };
};

export const ACTIVE_DIRECTION: DirectionId = "releve";

/**
 * Accueil : les couleurs « Glacier » (noir et blanc) d'avant le 23/12/2026, figées à la demande de la personne.
 * Changer la palette du site ne doit pas changer cette page.
 */
const HOME_LIGHT: Palette = {
  bg: "#ffffff", surface: "#ffffff", surfaceAlt: "#f4f4f2", ink: "#000000", inkMuted: "#6d6d6d", line: "#d4d4d4",
  accent: "#000000", accentInk: "#ffffff", accentSoft: "#efefef", icon: "#000000", cta: "#000000", ctaInk: "#ffffff", ctaLine: "#000000",
  info: "#1b4a86", warn: "#a63a00", danger: "#94161a",
  thread: "#c8102e",
  trace: "#86176f", traceCasing: "#ffffff",
  grades: GRADES_LIGHT, dangers: DANGERS_LIGHT, tons: TONS_LIGHT,
  map: {
    land: "#eeede6", wood: "#cddcc4", scrub: "#dde4ce", rock: "#d9d6cd", glacier: "#e6f2f7", glacierLine: "#7fb2cc", water: "#aed3e6", waterLine: "#4d93b8",
    park: "#6f9c78", building: "#c9c3b6", road: "#ffffff", roadCasing: "#8f8a7d", path: "#4a3b2a", aerialway: "#3d4448", boundary: "#8a7f8f",
    contour: "#b8a68c", contourStrong: "#8f7a5c", ink: "#000000", inkMuted: "#6d6d6d", label: "#1b2023", labelHalo: "#fbfbf8", shadow: "#4a5560", highlight: "#ffffff", sky: "#bcd7ea", horizon: "#eef1ee",
  },
};
const HOME_DARK: Palette = {
  bg: "#000000", surface: "#0a0a0a", surfaceAlt: "#161616", ink: "#ffffff", inkMuted: "#9a9a9a", line: "#333333",
  accent: "#ffffff", accentInk: "#000000", accentSoft: "#1f1f1f", icon: "#ffffff", cta: "#ffffff", ctaInk: "#0a0a0a", ctaLine: "#ffffff",
  info: "#93bff2", warn: "#ee6018", danger: "#ff8f8a",
  thread: "#ff4d5a",
  trace: "#ff8fe6", traceCasing: "#12171a",
  grades: GRADES_DARK, dangers: DANGERS_DARK, tons: TONS_DARK,
  map: {
    land: "#241b15", wood: "#1f2a22", scrub: "#26291e", rock: "#2f2a25", glacier: "#26383f", glacierLine: "#5b93ab", water: "#17384a", waterLine: "#3f7f9f",
    park: "#4f7d5a", building: "#3a312a", road: "#6a6059", roadCasing: "#1f1712", path: "#e0c9a0", aerialway: "#c3cccf", boundary: "#8c7f96",
    contour: "#54432f", contourStrong: "#7d6847", ink: "#ffffff", inkMuted: "#9a9a9a", label: "#f4e6d2", labelHalo: "#1f1712", shadow: "#000000", highlight: "#6a5a4a", sky: "#0b1622", horizon: "#1c2a33",
  },
};

/** Proche de l'orange du danger 3 : icônes et traits fins seulement, jamais sur la carte ni à côté d'un degré. */
const EMBER = "#cc6437";

const releve: Direction = {
  id: "releve",
  name: "Braise",
  summary: "Noir profond et anthracite la nuit, blanc et os le jour, une seule teinte : un orange braise sur les icônes, les traits fins et le bouton de ton normal (29/12/2026), jamais en petit texte. Les autres couleurs restent à l'information : danger, alertes, trace, eau. Choix de la personne le 26/12/2026 ; l'accueil garde le « Glacier » noir et blanc.",
  fonts: {
    display: '"Inter Variable", "Helvetica Neue", Arial, sans-serif',
    text: '"Inter Variable", "Helvetica Neue", Arial, sans-serif',
    data: '"Inter Variable", "Helvetica Neue", Arial, sans-serif',
  },
  radius: "0px",
  headingTransform: "none",
  home: { light: HOME_LIGHT, dark: HOME_DARK },
  light: {
    bg: "#edebe7", surface: "#ffffff", surfaceAlt: "#dfddd9", ink: "#0b0b0b", inkMuted: "#484848", line: "#cecece",
    accent: "#272a2a", accentInk: "#ffffff", accentSoft: "#cecece", icon: EMBER, cta: "#0b0b0b", ctaInk: "#ffffff", ctaLine: "#0b0b0b",
    info: "#1b4a86", warn: "#a63a00", danger: "#94161a",
    thread: "#c8102e",
    trace: "#86176f", traceCasing: "#ffffff",
    grades: GREYS_LIGHT, dangers: DANGERS_LIGHT, tons: TONS_LIGHT,
    map: {
      land: "#edebe7", wood: "#cddcc4", scrub: "#dde4ce", rock: "#dfddd9", glacier: "#e6f2f7", glacierLine: "#7fb2cc", water: "#aed3e6", waterLine: "#4d93b8",
      park: "#6f9c78", building: "#cecece", road: "#ffffff", roadCasing: "#8a8a8a", path: "#3a3a3a", aerialway: "#3d4448", boundary: "#8a7f8f",
      contour: "#a9a9a9", contourStrong: "#7c7c7c", ink: "#000000", inkMuted: "#6d6d6d", label: "#1f1f1f", labelHalo: "#fafafa", shadow: "#565656", highlight: "#ffffff", sky: "#bcd7ea", horizon: "#eeeeee",
    },
  },
  dark: {
    bg: "#0b0b0b", surface: "#272a2a", surfaceAlt: "#373a3a", ink: "#ffffff", inkMuted: "#cecece", line: "#484848",
    accent: "#dfddd9", accentInk: "#0b0b0b", accentSoft: "#484848", icon: EMBER, cta: "#ffffff", ctaInk: "#0b0b0b", ctaLine: "#ffffff",
    info: "#93bff2", warn: "#ff9850", danger: "#ff8f8a",
    thread: "#ff4d5a",
    trace: "#ff8fe6", traceCasing: "#12171a",
    grades: GREYS_DARK, dangers: DANGERS_DARK, tons: TONS_DARK,
    map: {
      land: "#1c1c1c", wood: "#1f2a22", scrub: "#26291e", rock: "#2a2a2a", glacier: "#26383f", glacierLine: "#5b93ab", water: "#17384a", waterLine: "#3f7f9f",
      park: "#4f7d5a", building: "#333333", road: "#616161", roadCasing: "#161616", path: "#cccccc", aerialway: "#c3cccf", boundary: "#8c7f96",
      contour: "#454545", contourStrong: "#6b6b6b", ink: "#ffffff", inkMuted: "#9a9a9a", label: "#ececec", labelHalo: "#161616", shadow: "#000000", highlight: "#5c5c5c", sky: "#0b1622", horizon: "#262626",
    },
  },
};

const membrane: Direction = {
  id: "membrane",
  name: "Membrane",
  summary: "Équipement technique : graphite, bleu signal, titres condensés.",
  fonts: {
    display: '"Barlow Condensed", "Arial Narrow", sans-serif',
    text: '"Barlow", "Helvetica Neue", Arial, sans-serif',
    data: '"Barlow", "Helvetica Neue", Arial, sans-serif',
  },
  radius: "2px",
  headingTransform: "uppercase",
  light: {
    bg: "#f3f4f6", surface: "#ffffff", surfaceAlt: "#e7eaee", ink: "#0b0d10", inkMuted: "#414750", line: "#c3c9d1",
    accent: "#1c37bd", accentInk: "#ffffff", accentSoft: "#dce2fb", icon: "#1c37bd", cta: "#1c37bd", ctaInk: "#ffffff", ctaLine: "#1c37bd",
    info: "#17498c", warn: "#764b00", danger: "#93141c",
    thread: "#d3121f",
    trace: "#a80c53", traceCasing: "#ffffff",
    grades: GRADES_LIGHT, dangers: DANGERS_LIGHT, tons: TONS_LIGHT,
    map: {
      land: "#eef0f2", wood: "#d3dfd6", scrub: "#e0e6df", rock: "#d8dadd", glacier: "#e8f1fa", glacierLine: "#7ea6d0", water: "#b3d0ee", waterLine: "#4579b0",
      park: "#6d927c", building: "#c6cad0", road: "#ffffff", roadCasing: "#80868f", path: "#23282f", aerialway: "#1c37bd", boundary: "#7d7a96",
      contour: "#abb1ba", contourStrong: "#757d89", ink: "#0b0d10", inkMuted: "#414750", label: "#0b0d10", labelHalo: "#ffffff", shadow: "#3d4654", highlight: "#ffffff", sky: "#b9cfee", horizon: "#eef1f6",
    },
  },
  dark: {
    bg: "#090a0c", surface: "#121418", surfaceAlt: "#1d2026", ink: "#f4f5f7", inkMuted: "#a9b0bb", line: "#333945",
    accent: "#a3b5ff", accentInk: "#0a1135", accentSoft: "#1b2553", icon: "#a3b5ff", cta: "#a3b5ff", ctaInk: "#0a1135", ctaLine: "#a3b5ff",
    info: "#93bcf5", warn: "#f2c266", danger: "#ffa4a0",
    thread: "#ff4a52",
    trace: "#ff7fb2", traceCasing: "#0b0d10",
    grades: GRADES_DARK, dangers: DANGERS_DARK, tons: TONS_DARK,
    map: {
      land: "#16181c", wood: "#18241f", scrub: "#1c2420", rock: "#25272c", glacier: "#202e42", glacierLine: "#5782b4", water: "#142c4a", waterLine: "#3a6ea8",
      park: "#47705a", building: "#2f333a", road: "#555c68", roadCasing: "#090a0c", path: "#e2e6ec", aerialway: "#a3b5ff", boundary: "#827d9e",
      contour: "#3a404a", contourStrong: "#5a6271", ink: "#f4f5f7", inkMuted: "#a9b0bb", label: "#f4f5f7", labelHalo: "#0b0d10", shadow: "#000000", highlight: "#4e5870", sky: "#070d1c", horizon: "#16203a",
    },
  },
};

const cairn: Direction = {
  id: "cairn",
  name: "Cairn",
  summary: "Carte papier : sable, encre brune, ardoise, caractères très lisibles.",
  fonts: {
    display: '"Bricolage Grotesque Variable", Georgia, sans-serif',
    text: '"Atkinson Hyperlegible Next Variable", "Helvetica Neue", Arial, sans-serif',
    data: '"Atkinson Hyperlegible Next Variable", "Helvetica Neue", Arial, sans-serif',
  },
  radius: "14px",
  headingTransform: "none",
  light: {
    bg: "#eee6d8", surface: "#f8f3e9", surfaceAlt: "#e5dac7", ink: "#1e1a14", inkMuted: "#4f463a", line: "#c8bba4",
    accent: "#27455a", accentInk: "#ffffff", accentSoft: "#d3dde4", icon: "#27455a", cta: "#27455a", ctaInk: "#ffffff", ctaLine: "#27455a",
    info: "#1e4a78", warn: "#6f4700", danger: "#8c1717",
    thread: "#c4141c",
    trace: "#74228a", traceCasing: "#ffffff",
    grades: GRADES_LIGHT, dangers: DANGERS_LIGHT, tons: TONS_LIGHT,
    map: {
      land: "#f0e8d8", wood: "#cfd6b2", scrub: "#e0dfc0", rock: "#ddd1bd", glacier: "#e4eff0", glacierLine: "#86afb6", water: "#b4d2d6", waterLine: "#4f8a95",
      park: "#768a57", building: "#cbbba3", road: "#fffaf0", roadCasing: "#8f7d63", path: "#5a3d22", aerialway: "#453c30", boundary: "#8d7590",
      contour: "#c0a37e", contourStrong: "#93744c", ink: "#1e1a14", inkMuted: "#4f463a", label: "#231e17", labelHalo: "#f8f3e9", shadow: "#5a4a36", highlight: "#fffdf6", sky: "#c4d8dc", horizon: "#f1ead9",
    },
  },
  dark: {
    bg: "#14110d", surface: "#1d1914", surfaceAlt: "#29231c", ink: "#f2ebdd", inkMuted: "#b8ac98", line: "#41392e",
    accent: "#a9c8dc", accentInk: "#0e2230", accentSoft: "#213441", icon: "#a9c8dc", cta: "#a9c8dc", ctaInk: "#0e2230", ctaLine: "#a9c8dc",
    info: "#9cc4ea", warn: "#efc471", danger: "#ffa89c",
    thread: "#ff5148",
    trace: "#e59bf5", traceCasing: "#1e1a14",
    grades: GRADES_DARK, dangers: DANGERS_DARK, tons: TONS_DARK,
    map: {
      land: "#1f1b15", wood: "#222819", scrub: "#28291c", rock: "#2f2a22", glacier: "#243336", glacierLine: "#548088", water: "#16343a", waterLine: "#3c737e",
      park: "#5f7345", building: "#3a3228", road: "#675b48", roadCasing: "#14110d", path: "#e3caa4", aerialway: "#d3c8b4", boundary: "#8f7a94",
      contour: "#55462f", contourStrong: "#80694a", ink: "#f2ebdd", inkMuted: "#b8ac98", label: "#f2ebdd", labelHalo: "#1e1a14", shadow: "#000000", highlight: "#6a604c", sky: "#0d1719", horizon: "#232a26",
    },
  },
};

export const directions: Direction[] = [releve, membrane, cairn];

export const getDirection = (id: DirectionId): Direction => directions.find((d) => d.id === id) ?? releve;

function paletteEntries(p: Palette): Array<[string, string]> {
  return [
    ["bg", p.bg], ["surface", p.surface], ["surface-alt", p.surfaceAlt], ["ink", p.ink], ["ink-muted", p.inkMuted], ["line", p.line],
    ["accent", p.accent], ["accent-ink", p.accentInk], ["accent-soft", p.accentSoft], ["icon", p.icon], ["cta", p.cta], ["cta-ink", p.ctaInk], ["cta-line", p.ctaLine], ["info", p.info], ["warn", p.warn], ["danger", p.danger],
    ["trace", p.trace], ["trace-casing", p.traceCasing], ["thread", p.thread], ...p.grades.map((color, i): [string, string] => [`grade-${i + 1}`, color]), ...p.dangers.map((color, i): [string, string] => [`danger-${i + 2}`, color]), ["map-ink", p.map.ink], ["map-land", p.map.land], ["map-contour", p.map.contour], ["map-contour-strong", p.map.contourStrong], ["map-glacier", p.map.glacier], ["map-sky", p.map.sky], ["map-horizon", p.map.horizon],
    ...Object.entries(p.tons).flatMap(([ton, couleurs]) => Object.entries(couleurs).map(([role, color]): [string, string] => [`ton-${ton}-${role}`, color])),
  ];
}

const paletteVars = (p: Palette) => declarations(paletteEntries(p));

const nappeEntries = (nappe: Record<string, string>) => Object.values(nappe).map((channels, i): [string, string] => [`nappe-${i + 1}`, channels]);
const declarations = (entries: Array<[string, string]>) => entries.map(([key, value]) => `--as-${key}:${value};`).join("");

const fontEntries = (d: Direction): Array<[string, string]> => [
  ["font-display", d.fonts.display], ["font-text", d.fonts.text], ["font-data", d.fonts.data], ["radius", d.radius], ["heading-transform", d.headingTransform],
  ...nappeEntries(NAPPE),
];

/** Accueil « de nuit » : fond noir imposé, quel que soit le thème choisi ailleurs. */
export function nightPalette(id: DirectionId): Palette {
  const { dark, home } = getDirection(id);
  return { ...(home?.dark ?? dark), bg: "#000000", surface: "#0a0c0e", surfaceAlt: "#14171a", ink: "#f5f7f4", inkMuted: "#b7c1be", line: "#252b2e", icon: "#f5f7f4", cta: "#f5f7f4", ctaInk: "#0a0c0e", ctaLine: "#f5f7f4" };
}

/** Appliqué à tout le document tant qu'un élément porte `data-nuit` (l'en-tête, sur l'accueil seulement). */
export function nightCss(id: DirectionId): string {
  const nappe = getDirection(id).home ? declarations(nappeEntries(NAPPE_ACCUEIL)) : "";
  return `:root:root:has([data-nuit]){${paletteVars(nightPalette(id))}${nappe}color-scheme:dark}`;
}

/** Les mêmes variables sous forme de style en ligne, pour afficher une direction précise (page de comparaison). */
export function styleVars(d: Direction, mode: "light" | "dark"): Record<string, string> {
  return Object.fromEntries([...fontEntries(d), ...paletteEntries(d[mode])].map(([key, value]) => [`--as-${key}`, value]));
}

/** Variables CSS d'une direction : thème clair par défaut, sombre selon le système ou forcé par `data-theme`. */
export function themeCss(id: DirectionId, scope = ":root"): string {
  const d = getDirection(id);
  const shared = declarations(fontEntries(d));
  const band = d.home ? `${paletteVars(d.home.light)}${declarations(nappeEntries(NAPPE_ACCUEIL))}` : paletteVars(d.light);
  const root = scope === ":root";
  return [
    `${scope}{${shared}${paletteVars(d.light)}color-scheme:light}`,
    // Bande claire posée sur l'accueil de nuit (les quatre lignes numérotées) : palette claire, quel que soit le thème.
    `.clair{${band}color-scheme:light;background:var(--as-bg);color:var(--as-ink)}`,
    `@media (prefers-color-scheme: dark){:root:not([data-theme="light"])${root ? "" : ` ${scope}`}{${paletteVars(d.dark)}color-scheme:dark}}`,
    `:root[data-theme="dark"]${root ? "" : ` ${scope}`}{${paletteVars(d.dark)}color-scheme:dark}`,
  ].join("\n");
}
