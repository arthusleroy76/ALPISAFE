/** Rectangle à l'écran, comme `getBoundingClientRect`. */
export type Box = { left: number; top: number; right: number; bottom: number };
export type Padding = { top: number; right: number; bottom: number; left: number };

/** Bande de carte que l'on garde toujours pour cadrer, même sous un panneau presque plein écran. */
const MIN_VISIBLE_PX = 96;
const FIT_MARGIN_PX = 56;

/**
 * Marges de la carte recouvertes par ce qui est posé dessus : l'en-tête en haut, le panneau à gauche
 * (grand écran) ou en bas (téléphone). Le cadrage vise ainsi la partie que l'on voit.
 */
export function visiblePadding(map: Box, header: Box | null, panel: Box | null): Padding {
  const width = map.right - map.left;
  const height = map.bottom - map.top;
  const shown = panel && panel.right > panel.left && panel.bottom > panel.top ? panel : null;
  const sheet = shown ? shown.right - shown.left >= width * 0.9 : false;
  const room = (value: number, max: number) => Math.round(Math.max(0, Math.min(value, max)));

  const top = room(header ? header.bottom - map.top : 0, height - MIN_VISIBLE_PX);
  const bottom = room(shown && sheet ? map.bottom - shown.top : 0, height - MIN_VISIBLE_PX - top);
  const left = room(shown && !sheet ? shown.right - map.left : 0, width - MIN_VISIBLE_PX);
  return { top, right: 0, bottom, left };
}

/** Respiration autour d'une trace cadrée, réduite quand la partie visible est petite. */
export function fitMargin(size: { width: number; height: number }, padding: Padding): number {
  const visible = Math.min(size.width - padding.left - padding.right, size.height - padding.top - padding.bottom);
  return Math.max(0, Math.min(FIT_MARGIN_PX, Math.floor(visible / 4)));
}

/** Bande laissée à la trace quand tout le reste est couvert. */
const MIN_TRACK_PX = 32;

/**
 * Marges de cadrage d'une trace, côté par côté, dans la partie visible (`covered` retiré) : ce qui est posé
 * sur la carte (commandes, échelle, sources, coordonnées du centre) repousse la trace vers la bande libre.
 * Une boîte plus haute que large est une colonne de côté ; les autres sont des bandes en haut ou en bas.
 */
export function fitPadding(map: Box, covered: Padding, chrome: Box[]): Padding {
  const visible = { left: map.left + covered.left, top: map.top + covered.top, right: map.right - covered.right, bottom: map.bottom - covered.bottom };
  const width = Math.max(0, visible.right - visible.left);
  const height = Math.max(0, visible.bottom - visible.top);
  const inset: Padding = { top: 0, right: 0, bottom: 0, left: 0 };
  for (const box of chrome) {
    const overlaps = box.right > box.left && box.bottom > box.top
      && box.left < visible.right && box.right > visible.left && box.top < visible.bottom && box.bottom > visible.top;
    if (!overlaps) continue;
    if (box.bottom - box.top > (box.right - box.left) * 1.5) {
      if ((box.left + box.right) / 2 > (visible.left + visible.right) / 2) inset.right = Math.max(inset.right, visible.right - box.left);
      else inset.left = Math.max(inset.left, box.right - visible.left);
    } else if ((box.top + box.bottom) / 2 < (visible.top + visible.bottom) / 2) inset.top = Math.max(inset.top, box.bottom - visible.top);
    else inset.bottom = Math.max(inset.bottom, visible.bottom - box.top);
  }
  // Jamais plus que ce qui laisse une bande à la trace : les marges se réduisent ensemble.
  const shrink = (a: number, b: number, room: number) => {
    const total = a + b;
    const max = Math.max(0, room - MIN_TRACK_PX);
    return total > max && total > 0 ? [Math.floor((a * max) / total), Math.floor((b * max) / total)] : [a, b];
  };
  [inset.top, inset.bottom] = shrink(inset.top, inset.bottom, height);
  [inset.left, inset.right] = shrink(inset.left, inset.right, width);
  const free = Math.min(width - inset.left - inset.right, height - inset.top - inset.bottom);
  const margin = Math.max(0, Math.min(FIT_MARGIN_PX, Math.floor(free / 4)));
  return { top: inset.top + margin, right: inset.right + margin, bottom: inset.bottom + margin, left: inset.left + margin };
}
