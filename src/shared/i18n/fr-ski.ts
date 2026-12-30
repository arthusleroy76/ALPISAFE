/**
 * Textes des domaines skiables. À part de `fr.ts`, qui part avec toutes les pages
 * (budget de poids de `tests/e2e/performance.spec.ts`).
 */

/** D'où part la recherche : la carte ; dans Préparer, le départ de la trace ou le lieu. */
export type SkiOrigin = "center" | "start" | "place";

const around = (point: string) =>
  `Domaines et pistes de ski alpin dessinés dans OpenStreetMap, cherchés dans un carré d’environ 10 km de côté autour ${point}. Hors de ce carré, rien n’est cherché, même si ta sortie y passe.`;
const POINT: Record<SkiOrigin, string> = { center: "du centre de la carte", start: "du départ", place: "du lieu" };
const kept = "Le relais d’AlpiSafe garde la réponse 15 minutes ; rien d’autre n’est gardé après la page.";
const counted = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

/** Le nom du repère d'un domaine anonyme. */
export const frSkiMap = { unnamed: "Domaine sans nom" };

export const frSki = {
  intro: {
    center: "Domaines et pistes de ski alpin dessinés dans OpenStreetMap, dans un rectangle de 10 km autour du centre de la carte.",
    start: around("du départ"),
    place: around("du lieu"),
  },
  sent: {
    center: `Quand tu lances la recherche, ce rectangle part chez Overpass (le service qui lit OpenStreetMap), jamais ta trace. ${kept}`,
    start: `Quand tu lances la recherche, ce carré, centré sur le départ de ta trace, part chez Overpass (le service qui lit OpenStreetMap), pas le reste de la trace. ${kept}`,
    place: `Quand tu lances la recherche, ce carré, centré sur le lieu de ta sortie, part chez Overpass (le service qui lit OpenStreetMap). ${kept}`,
  },
  search: {
    center: "Chercher autour du centre de la carte",
    start: "Chercher autour du départ",
    place: "Chercher autour du lieu",
  },
  noTrack: "Sans trace lue, la recherche part du lieu de ta sortie, qui n’est pas forcément ton départ.",
  massif: "Tu as choisi un massif entier : la recherche part de son centre approximatif et ne couvre pas tout le massif.",
  asking: "Demande à Overpass…",
  busy: "Overpass est occupé. Réessaie dans une minute.",
  failed: "Overpass n’a pas répondu, ou sa réponse est illisible. Réessaie plus tard.",
  none: "Aucun domaine skiable dessiné dans OpenStreetMap dans ce carré. Ça ne veut pas dire qu’il n’y en a pas.",
  noArea: "Aucun contour de domaine skiable dessiné ici, mais des pistes le sont.",
  areas: (n: number) => counted(n, "domaine trouvé", "domaines trouvés"),
  pistes: (n: number) => (n === 0 ? "aucun tronçon de piste de ski alpin dessiné" : counted(n, "tronçon de piste de ski alpin", "tronçons de piste de ski alpin")),
  onMap: ", en tirets sur la carte",
  capped: {
    areas: (max: number, origin: SkiOrigin) => `Au moins ${max} domaines : la réponse a atteint sa limite, il peut en manquer, y compris près ${POINT[origin]}.`,
    pistes: (max: number) => `Au moins ${max} tronçons de piste de ski alpin : la réponse a atteint sa limite, il peut en manquer.`,
  },
  list: "Domaines trouvés",
  unnamed: frSkiMap.unnamed,
  distance: {
    center: (d: string) => `son centre à ${d} du centre de la carte`,
    start: (d: string) => `centre à ${d} du départ, à vol d’oiseau`,
    place: (d: string) => `centre à ${d} du lieu, à vol d’oiseau`,
  },
  marker: "Le repère marque le centre approximatif du domaine, pas une remontée ni un parking.",
  modified: (day: string | null) => (day ? `objet modifié le ${day}` : "date de modification inconnue"),
  show: { center: "Montrer sur la carte", prep: "Voir sur la carte" },
  showLabel: { center: (name: string) => `Montrer ${name} sur la carte`, prep: (name: string) => `Voir sur la carte : ${name}` },
  osm: "Voir dans OpenStreetMap",
  showPistes: "Voir les pistes sur la carte",
  limitsLabel: "Ce que ces données ne disent pas",
  limits: [
    "Ces tracés ne disent pas si la piste est ouverte, enneigée ou damée.",
    "Des contributeurs les ont dessinés : il peut en manquer, et certains peuvent être anciens ou faux.",
    "En dehors des pistes balisées et ouvertes, le terrain d’un domaine n’est ni contrôlé ni protégé.",
    "La difficulté des pistes n’est pas reprise : elles ont toutes le même trait.",
    "AlpiSafe ne sait pas si tu peux emprunter ces pistes à pied, en raquettes ou à ski de randonnée, à la montée comme à la descente.",
    "La règle dépend de la station, de la commune ou du pays, et l’interdiction peut valoir aussi en journée.",
    "En dehors des heures d’ouverture, de nuit aussi, des dameuses peuvent travailler, parfois avec un câble d’acier à peine visible.",
  ],
  groomers: {
    label: "Dameuses et câbles : bpa, Club alpin suisse, Remontées mécaniques suisses et SKUS, lu le 30/12/2026",
    href: "https://www.bfu.ch/media/aoudotfv/info_skitouren_skipisten_a4_fr_rz_web.pdf",
  },
  remove: "Retirer les pistes de la carte",
  credit: "© les contributeurs d’OpenStreetMap, ODbL.",
};

/** Le repli de Préparer. Ces petits objets sont à part : eux seuls partent avec l'étape. */
export const frSkiFold = {
  title: "Domaines skiables",
  missing: "Les domaines skiables n’ont pas pu être chargés. Recharge la page avec du réseau.",
};
