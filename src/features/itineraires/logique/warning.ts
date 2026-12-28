/** Avertissement toujours visible avec un tracé de contributeurs, et écrit dans le GPX exporté. */
export const ROUTES_WARNING =
  "Tracé de contributeurs, approximatif, non vérifié par AlpiSafe. Il peut être ancien, faux, ou passer sur un terrain qui a changé (glacier, éboulement, sentier fermé).";

/** La Suisse à pied est un jeu officiel : ce n'est pas un tracé de contributeurs, et il n'est pas vérifié pour autant. */
const SWISS_WARNING =
  "Tracé officiel publié par l'OFROU, les cantons et SuisseMobile, non vérifié par AlpiSafe. La couche est mise à jour une fois par an : un chemin déplacé ou fermé depuis peut y figurer comme avant.";
export const routeWarning = (source: string) => (source === "ch" ? SWISS_WARNING : ROUTES_WARNING);
