/** Textes propres au bloc « Terrain de ta trace », à part de `fr-terrain.ts` : seule l'étape Conditions les charge. Aucun verdict, aucun degré de danger, aucun score. */
import { ASPECT_MIN_SLOPE } from "@/features/carte/relief/aspect";

const many = (count: number, one: string, more: string) => `${count} ${count > 1 ? more : one}`;

export const frTerrainBloc = {
  title: "Le terrain de ta trace",
  lead: "Portions raides, glaciers traversés et bulletin du jour, lus sous ta trace.",
  sent: "Au clic, ton appareil demande les tuiles de relief du secteur à Mapterhorn, les contours de glacier à l’IGN avec un rectangle arrondi autour de la trace, et les bulletins d’avalanche au relais d’AlpiSafe. La trace elle-même ne part pas.",
  noTrack: "Cette sortie n’a pas de trace : il n’y a rien à lire dessous. Importe un fichier GPX à l’étape « Lieu et date ».",
  addTrack: "Ajouter une trace",
  read: "Lire le terrain de la trace",
  again: "Relire le terrain",
  reading: "Lecture du terrain…",
  trackFailed: "La trace jointe n’a pas pu être lue : rien n’a été demandé.",
  failed: "La lecture n’a pas abouti. Réessaie avec du réseau.",
  kept: "Rien n’a pu être relu : la lecture précédente reste affichée.",
  steep: (slope: number) => `Portions à ${slope}° ou plus`,
  portion: (where: string, altitude: string, slope: number, aspects: string) => `${where}, ${altitude} : jusqu’à environ ${slope}°${aspects ? `, versant ${aspects}` : ""}`,
  span: (from: string, to: string) => `km ${from} à ${to}`,
  at: (where: string) => `vers le km ${where}`,
  more: (count: number) => (count > 1 ? `Voir les ${count} autres portions, moins raides` : "Voir l’autre portion, moins raide"),
  dropped: (count: number) => `${many(count, "portion moins raide n’est pas gardée", "portions moins raides ne sont pas gardées")} avec la sortie.`,
  slopesSource: (stepM: number, pixelM: number) => `Modèle de terrain Mapterhorn, sans date publiée : un point tous les ${stepM} m, pixel d’environ ${pixelM} m. La pente est lue sur environ 30 m : un ressaut plus court est lissé, et un passage court et raide peut manquer.`,
  credit: "Sources du relief (nouvel onglet)",

  glaciers: "Glaciers traversés",
  contour: (source: "ign" | "suisse" | "haut-adige") => (source === "ign" ? "un contour de glacier ou de névé" : "un contour de glacier"),
  crossed: (contour: string, name: string, outline: string, where: string, total: string) => `Ta trace traverse ${contour}${name ? `, ${name}` : ""} (${outline}) : ${where}, ${total} au total.`,
  crossedUnnamed: (count: number, outline: string, where: string, total: string) => `Ta trace traverse ${count} contours sans nom publié (${outline}) : ${where}, ${total} au total.`,
  cutSpans: ["portion n’est pas gardée", "portions ne sont pas gardées"],
  uncovered: (where: string[]) => `Contours de glacier non disponibles ici : ${where.join(", ")}. AlpiSafe les lit en France, en Suisse et au Haut-Adige seulement.`,
  glacierLimit: "Un contour a une date et ne dit rien des crevasses. AlpiSafe ne repère ni les crevasses, ni les séracs, ni les corniches.",

  bulletin: "Face au bulletin",
  noDay: "Aucun jour précis noté : aucun bulletin n’a été demandé. Choisis un jour à l’étape « Lieu et date », puis relis le terrain.",
  otherDay: (day: string) => `Croisement fait pour le ${day} : ta date a changé. Relis le terrain.`,
  cited: (source: string, regions: string, from: string, to: string) => `${source}${regions ? `, ${regions}` : ""} : bulletin valable du ${from} au ${to}.`,
  matched: `Portions à environ ${ASPECT_MIN_SLOPE}° ou plus dont l’orientation et l’altitude sont celles que cite ce bulletin :`,
  uncompared: (where: string[]) => `Non comparé au bulletin : ${where.join(", ")}. Pas de bulletin valable reçu ou lu par AlpiSafe pour ce secteur, bulletin sans orientation, ou relief manquant.`,
  others: (count: number) => `et ${many(count, "autre portion", "autres portions")}`,
  matchedPortion: (where: string, problems: string) => `${where} : ${problems}`,
  readAll: "Lis le bulletin en entier pour toute ta trace : les orientations et altitudes qu’il cite ne bornent pas le danger.",
  noAspect: "Ce bulletin ne donne pas d’orientation à croiser.",
  outside: (source: string, from: string, to: string, day: string) => `${source} : le bulletin reçu vaut du ${from} au ${to}. Il ne couvre pas le ${day} et n’a pas servi.`,
  altitudeMissing: "Le bulletin ne donne pas d’altitude pour une partie de ce qu’il cite : seule l’orientation a compté.",
  drawnLines: "Ton tracé est fait de lignes droites : pentes, versants, glaciers et comparaison au bulletin sont lus sous ces lignes, pas sous le chemin que tu suivras. Une pente raide ou un glacier à côté d’une ligne peut ne pas apparaître ici.",
};
