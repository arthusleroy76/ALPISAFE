/** Avertissement toujours visible avec un tracé de contributeurs, et écrit dans le GPX exporté. */
export const ROUTES_WARNING =
  "Tracé de contributeurs, approximatif, non vérifié par AlpiSafe. Il peut être ancien, faux, ou passer sur un terrain qui a changé (glacier, éboulement, sentier fermé).";

/** La Suisse à pied est un jeu officiel : ce n'est pas un tracé de contributeurs, et il n'est pas vérifié pour autant. */
const SWISS_WARNING =
  "Tracé officiel publié par l'OFROU, les cantons et SuisseMobile, non vérifié par AlpiSafe. La couche est mise à jour une fois par an : un chemin déplacé ou fermé depuis peut y figurer comme avant. Ces chemins sont conçus pour un terrain sans neige ni glace, que tu peux pourtant y trouver selon la saison et l'altitude. La catégorie n'est pas donnée ici : jaune, blanc-rouge-blanc (montagne) ou blanc-bleu-blanc (alpin, avec parfois névés, glaciers et escalade). Vérifie-la sur la carte swisstopo et sur les panneaux.";
/** Via ferrata et ski de randonnée d'OpenStreetMap. */
const WAY_WARNING =
  "Chemin dessiné par des contributeurs, non vérifié par AlpiSafe. À ski, cette ligne ne tient compte ni de la neige, ni des avalanches, ni des crevasses du jour. En via ferrata, elle ne dit rien de l'état des câbles et des échelons, ni de l'ouverture.";
const OFFICIAL_WARNING =
  "Tracé publié par un organisme public, non vérifié par AlpiSafe. La date affichée vient de la source, pas d’un relevé sur le terrain. Le balisage et l’état du sentier ne sont pas connus ici. Sous la neige ou la glace, c’est un autre terrain, et les marques peuvent être cachées.";
const PIECES_NOTICE =
  "Tracé en plusieurs morceaux : la source ne donne ni leur ordre ni leur sens. Le profil, la montée, la descente, les heures de passage et le demi-tour calculés dessus peuvent être faux.";
const DIRECTION_NOTICE = "La source ne dit pas le sens de parcours : vérifie-le avant de lire la montée, la descente et les heures.";
/**
 * Ce qu'on ne sait pas de l'ordre d'un tracé ; l'avertissement des morceaux suffit quand il est là. Aucun des jeux
 * publics relayés ne dit que l'ordre de ses points est le sens de marche (métadonnées lues le 28/12/2026).
 */
export const trackOrderNotice = (source: string | undefined, unordered?: boolean) => (unordered ? PIECES_NOTICE : source === "off" ? DIRECTION_NOTICE : null);
export const routeWarning = (source: string) => (source === "off" ? OFFICIAL_WARNING : source === "ch" ? SWISS_WARNING : source === "osm-way" ? WAY_WARNING : ROUTES_WARNING);
