import type { Palette, Ton } from "@/ui/styles/tokens";

/** Rapport de contraste WCAG 2.x entre deux couleurs hexadécimales `#rrggbb`. */
export function contrastRatio(a: string, b: string): number {
  const [high, low] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (high + 0.05) / (low + 0.05);
}

function luminance(hex: string): number {
  const value = Number.parseInt(hex.slice(1), 16);
  const [r, g, b] = [16, 8, 0].map((shift) => {
    const channel = ((value >> shift) & 255) / 255;
    return channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/** Part du ton (ou de l'encre) dans le voile d'un bouton discret, au repos puis au survol ; les mêmes que `globals.css`. */
export const VOILE = { repos: 0.07, survol: 0.14 } as const;
/** Part de la braise posée par le halo sur un bouton principal sans ton. */
export const HALO_NEUTRE = 0.45;

function mix(a: string, b: string, part: number): string {
  return `#${[1, 3, 5].map((i) => Math.round(parseInt(a.slice(i, i + 2), 16) * part + parseInt(b.slice(i, i + 2), 16) * (1 - part)).toString(16).padStart(2, "0")).join("")}`;
}

export type Couple = { nom: string; avant: string; fond: string; mini: number };

/** Tous les couples de couleurs des boutons d'une palette et le contraste que chacun doit tenir. */
export function toneCouples(p: Palette): Couple[] {
  const pages = [["bg", p.bg], ["surface", p.surface], ["surface-alt", p.surfaceAlt]] as const;
  const couples: Couple[] = [];
  const ajoute = (nom: string, avant: string, fond: string, mini = 4.5) => couples.push({ nom, avant, fond, mini });
  for (const ton of ["danger", "valide", "normal"] as Ton[]) {
    const { fond, encre, texte, halo } = p.tons[ton];
    ajoute(`${ton} : encre sur fond`, encre, fond);
    ajoute(`${ton} : encre sur halo`, encre, halo);
    for (const [nom, page] of pages) {
      ajoute(`${ton} : texte sur ${nom}`, texte, page);
      // Voile le plus dense : le texte du bouton discret au survol.
      ajoute(`${ton} : texte sur voile de ${nom}`, texte, mix(texte, page, VOILE.survol));
    }
    for (const [nom, page] of pages.slice(0, 2)) ajoute(`${ton} : fond contre ${nom}`, fond, page, 3);
  }
  for (const [nom, page] of pages) ajoute(`discret : encre sur voile de ${nom}`, p.ink, mix(p.ink, page, VOILE.survol));
  ajoute("principal : encre sous le halo", p.ctaInk, mix(p.tons.normal.fond, p.cta, HALO_NEUTRE));
  ajoute("désactivé : texte", p.inkMuted, p.surfaceAlt);
  return couples;
}
