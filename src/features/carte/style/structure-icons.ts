/** Formes des points du catalogue : une par catégorie, pour ne pas compter sur la couleur. Dessinées sans canvas. */
const SIZE = 40;
const HALO = 3;

/** Distance signée au bord de chaque forme, depuis le centre : négative à l'intérieur. */
const SHAPES: Record<string, (x: number, y: number) => number> = {
  refuge: (x, y) => Math.max(Math.abs(x), Math.abs(y)) - 13,
  cabane: (x, y) => Math.max(y - 12, (Math.abs(x) * 26 - (y + 15) * 16) / Math.hypot(26, 16)),
  abri: (x, y) => Math.hypot(x, y) - 13,
  bivouac: (x, y) => (Math.abs(x) + Math.abs(y) - 17) / Math.SQRT2,
  autre: (x, y) => Math.abs(Math.hypot(x, y) - 9.5) - 4,
};

const rgb = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));

/** `structure:<catégorie>:<encre>:<halo>` ; `null` pour une autre image. */
export function structureImage(id: string): { width: number; height: number; data: Uint8ClampedArray } | null {
  const [prefix, category, ink, halo] = id.split(":");
  const shape = SHAPES[category];
  if (prefix !== "structure" || !shape) return null;
  const [inside, around] = [rgb(ink), rgb(halo)];
  const data = new Uint8ClampedArray(SIZE * SIZE * 4);
  for (let y = 0; y < SIZE; y++) {
    for (let x = 0; x < SIZE; x++) {
      const [dx, dy] = [x + 0.5 - SIZE / 2, y + 0.5 - SIZE / 2];
      const d = shape(dx, dy);
      // Le trou de l'anneau est plein de halo : la carte ne doit pas passer à travers.
      const hole = category === "autre" && Math.hypot(dx, dy) < 9.5;
      const i = (y * SIZE + x) * 4;
      data.set(d <= 0 ? inside : around, i);
      data[i + 3] = d <= HALO || hole ? 255 : 0;
    }
  }
  return { width: SIZE, height: SIZE, data };
}
