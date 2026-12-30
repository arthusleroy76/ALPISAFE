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

export type Ton = "danger" | "valide" | "moyen";
/** Un ton de bouton : `fond` plein et `encre` posée dessus, `texte` lisible sur les fonds de page (contour, bouton discret). */
export type CouleursTon = { fond: string; encre: string; texte: string };

export type Palette = {
  /** Sens d'un bouton (30/12/2026) : `valide` valide ou avance, `danger` annule, retire ou arrête, `moyen` entre les deux. */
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
export const GRADES_DARK = ["#5b7da8", "#6e91bd", "#83a5d0", "#98b9e0", "#aecbee", "#c6dcf8", "#e2eefe"] as const;

const GREYS_LIGHT = ["#757575", "#656565", "#555555", "#464646", "#373737", "#282828", "#161616"] as const;
const GREYS_DARK = ["#828282", "#959595", "#a8a8a8", "#bbbbbb", "#cecece", "#e1e1e1", "#f5f5f5"] as const;

/** La même échelle dans toutes les directions : c'est une donnée, pas un habillage. */
export const DANGERS_LIGHT = ["#e8c000", "#c25400", "#c4161c", "#5c060a"] as const;
export const DANGERS_DARK = ["#ffd93b", "#ff9431", "#ff5a4d", "#a80f1a"] as const;

/** Les mêmes dans toutes les directions. Aucune valeur n'est une teinte de l'échelle d'avalanche (test). */
export const TONS_LIGHT: Record<Ton, CouleursTon> = {
  danger: { fond: "#b3261e", encre: "#ffffff", texte: "#8c1710" },
  valide: { fond: "#1f6b3a", encre: "#ffffff", texte: "#14532b" },
  moyen: { fond: "#c86a0a", encre: "#0b0b0b", texte: "#7a4300" },
};
export const TONS_DARK: Record<Ton, CouleursTon> = {
  danger: { fond: "#f0665e", encre: "#0b0b0b", texte: "#ffaca6" },
  valide: { fond: "#4fb072", encre: "#0b0b0b", texte: "#8edca8" },
  moyen: { fond: "#f0a247", encre: "#0b0b0b", texte: "#ffc27a" },
};

/**
 * Nappe : un fond décoratif, une fois par page, jamais derrière une donnée ni dans une commande. Canaux RVB séparés par
 * des espaces, pour `rgb(var(--as-nappe-1) / .5)`. L'ordre est celui des variables `--as-nappe-1..3`.
 */
export const NAPPE = { clair: "255 255 255", moyen: "186 186 186", fonce: "120 120 120" } as const;
/** Celle de l'accueil : trois teintes froides, loin de l'échelle d'avalanche. */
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
  /** Palette de nuit propre à l'accueil, quand il ne suit pas celles du site. */
  home?: Palette;
};

export const ACTIVE_DIRECTION: DirectionId = "releve";

/** Proche de l'orange du danger 3 : icônes et traits fins seulement, jamais sur la carte ni à côté d'un degré. */
const EMBER = "#cc6437";

/** La direction en ligne. Les cartes la lisent d'ici, sans charger les deux autres (`directions.ts`). */
export const releve: Direction = {
  id: "releve",
  name: "Braise",
  summary: "Noir profond et anthracite la nuit, blanc et os le jour, une seule teinte : un orange braise sur les icônes et les traits fins, jamais en petit texte. Les autres couleurs restent à l'information : danger, alertes, trace, eau. Choix de la personne le 26/12/2026 ; l'accueil garde le « Glacier » noir et blanc.",
  fonts: {
    display: '"Inter Variable", "Helvetica Neue", Arial, sans-serif',
    text: '"Inter Variable", "Helvetica Neue", Arial, sans-serif',
    data: '"Inter Variable", "Helvetica Neue", Arial, sans-serif',
  },
  radius: "0px",
  headingTransform: "none",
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
