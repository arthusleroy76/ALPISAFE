/**
 * Ce que la page Sources dit des itinéraires en ligne : seulement ce qui part vraiment, et seulement
 * pour les sources branchées. Les deux coupées, la fonction n'existe pas et la page n'en parle pas.
 */
import { CLIP_MARGIN_M, ROUTES_RADIUS_M } from "@/shared/geo/geo";

const km = (m: number) => `${Math.round(m / 1000)} km`;
const SIDE = km(2 * ROUTES_RADIUS_M);
const MARGIN = km(CLIP_MARGIN_M);
const WIDE_SIDE = km(2 * (ROUTES_RADIUS_M + CLIP_MARGIN_M));

export type RoutesDisclosure = {
  /** Fragment de la description de la page. */
  description: string;
  /** Paragraphe « Ce qui part quand tu cherches un itinéraire ». */
  sent: string;
  /** Ce qu'AlpiSafe garde, et ce qu'il laisse chez la source. */
  kept: string;
  /** Puce « Ce que ces données ne garantissent pas ». */
  guarantee: string;
};

export function routesDisclosure({ c2c, osm, ch = false, official = {} }: { c2c: boolean; osm: boolean; ch?: boolean; official?: { paca?: boolean; hg?: boolean; nav?: boolean } }): RoutesDisclosure | null {
  const { paca = false, hg = false, nav = false } = official;
  const published = paca || hg || nav;
  if (!c2c && !osm && !ch && !published) return null;
  const sent = [
    "Rien ne part sans que tu lances la recherche.",
    c2c
      ? `camptocamp reçoit, par le serveur d’AlpiSafe, un rectangle d’environ ${SIDE} de côté autour du centre de la carte, puis le numéro de chaque fiche que tu ouvres. Le serveur s’annonce comme tel, envoie 30 demandes par minute au plus et garde les réponses une heure.`
      : "",
    osm
      ? `OpenStreetMap reçoit par Overpass, par le serveur d’AlpiSafe, ${c2c ? "le même rectangle" : `un rectangle d’environ ${SIDE} de côté autour du centre de la carte`} pour les sentiers balisés, les via ferrata et les traces de ski de randonnée, selon l’activité ; pour chaque fiche que tu ouvres, son numéro et ce rectangle élargi de ${MARGIN} de chaque côté, soit environ ${WIDE_SIDE} de côté.`
      : "",
    ch
      ? "geo.admin.ch reçoit, directement depuis ton appareil et avec l’adresse de connexion comme toute requête web, le rectangle de la recherche quand il est en Suisse, au Liechtenstein ou près d’eux, France comprise, puis le numéro de l’itinéraire officiel que tu ouvres ; pour les fermetures et déviations, seulement au clic, le rectangle qui entoure un itinéraire ou ta trace passant par ces deux pays."
      : "",
    paca || hg
      ? `Quand le rectangle cherché touche la zone de ${[paca && "Chemins des Parcs", hg && "la Haute-Garonne"].filter(Boolean).join(" ou de ")}, il part, par le serveur d’AlpiSafe, chez ${[paca && "DataSud", hg && "le Département de la Haute-Garonne"].filter(Boolean).join(" ou chez ")}, puis ${[paca && "le numéro", hg && "le nom"].filter(Boolean).join(" ou ")} de la fiche que tu ouvres.`
      : "",
    nav ? "Le GR 11 de Navarre est un fichier d’AlpiSafe : rien ne part chez son éditeur." : "",
    ch ? "Ni les points de ta trace ni ta position ne sont joints." : "Ni ta trace ni ta position ne sont jointes.",
  ].filter(Boolean).join(" ");
  const kept = c2c
    ? "AlpiSafe ne garde que le tracé et des faits courts (nom, cotations, dates, longueur, orientations) ; les descriptions, sorties et récits de camptocamp restent chez lui, en liens."
    : "AlpiSafe ne garde que le tracé et des faits courts (nom, numéro, date de la liste des chemins).";
  return {
    description: "les itinéraires en ligne",
    sent,
    kept,
    guarantee: [
      c2c || osm ? `Un itinéraire en ligne ${[c2c ? "de camptocamp" : "", osm ? "d’OpenStreetMap" : ""].filter(Boolean).join(" ou ")} est un tracé de contributeurs, approximatif et non vérifié par AlpiSafe : il peut être ancien, faux, ou passer sur un terrain qui a changé.` : "",
      published ? "Un sentier publié par un organisme public n’est pas vérifié par AlpiSafe. Sa date vient de la source : fiche, jeu entier ou couche. Son balisage et son état ne sont pas connus. Sous la neige ou la glace, c’est un autre terrain." : "",
      ch ? "Le tracé de La Suisse à pied est officiel, publié par l’OFROU, les cantons et SuisseMobile : non vérifié par AlpiSafe, il est mis à jour une fois par an." : "",
    ].filter(Boolean).join(" "),
  };
}
