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
