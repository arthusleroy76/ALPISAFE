/** Le cadre commun des cartes et le menu « Options de carte ». Les langues du catalogue les redonnent dans `refuges/`. */
export const mapFrameTexts = {
  group: "Affichage de la carte",
  options: "Options de carte",
  optionsShort: "Options",
  enlarge: "Agrandir la carte",
  enlargeShort: "Agrandir",
  reduce: "Réduire la carte",
  reduceShort: "Réduire",
  hide: "Masquer la carte",
  hideShort: "Masquer",
  show: "Afficher la carte",
  view: "Vue en deux ou trois dimensions",
  relief: "Relief réel, non exagéré.",
  reliefDown: "Le relief ne répond pas : la carte reste en 2D.",
  reliefOff: "Le relief n’est pas configuré : la carte reste en 2D.",
  zoom: "Zoom",
  zoomIn: "Zoomer",
  zoomOut: "Dézoomer",
  bearing: "Orientation",
  turnLeft: "Tourner vers la gauche",
  turnRight: "Tourner vers la droite",
  pitch: "Inclinaison",
  pitchMore: "Incliner davantage",
  pitchLess: "Redresser la vue",
  pitchOff: "Active en 3D.",
  missing: "Ces réglages n’ont pas pu être chargés. Vérifie ta connexion.",
  reset: "Remettre le cadrage à zéro",
  /** Du nord, dans le sens des aiguilles d’une montre. */
  points: ["Nord", "Nord-est", "Est", "Sud-est", "Sud", "Sud-ouest", "Ouest", "Nord-ouest"] as readonly string[],
};

export type MapFrameWords = typeof mapFrameTexts;
