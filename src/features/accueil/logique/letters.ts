/** Lettres animées de l'accueil. */
export type Letter = { char: string; index: number };

/** Attraction exercée par la souris sur une lettre : 1 sous le pointeur, 0 au-delà du rayon. */
export function letterForce(dx: number, dy: number, radius: number): number {
  const distance = Math.hypot(dx, dy);
  return distance >= radius ? 0 : (1 - distance / radius) ** 2;
}

/** Part du chemin qu'une lettre parcourt en `elapsed` millisecondes : la même allure à toute cadence d'images. */
export const letterEase = (elapsed: number) => 1 - Math.exp(-Math.min(250, elapsed) / 75);

/** Mots puis lettres, numérotées d'un bout à l'autre pour décaler les apparitions. */
export function splitLetters(text: string): Letter[][] {
  let index = 0;
  return text.split(" ").map((word) => Array.from(word, (char) => ({ char, index: index++ })));
}
