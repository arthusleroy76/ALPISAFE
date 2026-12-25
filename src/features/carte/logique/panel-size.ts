/** Taille du panneau de la carte choisie par la personne, gardée sur l'appareil. */
export const PANEL_SIZE_KEY = "alpisafe:panneau";
/** Largeurs en pixels sous lesquelles le panneau ou la carte ne s'utilisent plus. Reprises dans `globals.css`. */
export const PANEL_MIN_WIDTH = 360;
export const MAP_MIN_WIDTH = 368;

export const clampPanelWidth = (width: number, total: number) => Math.round(Math.min(Math.max(width, PANEL_MIN_WIDTH), total - MAP_MIN_WIDTH));

/** `w` : largeur sur ordinateur ; `h` : hauteur du panneau sur téléphone. Absents : tailles par défaut. */
export type PanelSize = { w?: number; h?: number };

export function parsePanelSize(raw: string | null): PanelSize {
  try {
    const data = JSON.parse(raw ?? "null") as Record<string, unknown> | null;
    const size: PanelSize = {};
    for (const key of ["w", "h"] as const) {
      const value = data?.[key];
      if (typeof value === "number" && Number.isFinite(value) && value > 0) size[key] = value;
    }
    return size;
  } catch {
    return {};
  }
}

/** Posé avant le premier affichage, comme le thème : le panneau ne saute pas au chargement. Les bornes sont dans le CSS. */
export const panelSizeScript = `try{var s=JSON.parse(localStorage.getItem("${PANEL_SIZE_KEY}"))||{};[["w","--panel-user"],["h","--sheet-user"]].forEach(function(p){var v=s[p[0]];if(typeof v==="number"&&v>0&&isFinite(v))document.documentElement.style.setProperty(p[1],v+"px")})}catch(e){}`;
