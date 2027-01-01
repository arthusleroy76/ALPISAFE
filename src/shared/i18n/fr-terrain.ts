/** Textes du « terrain de ta trace » repris par la fiche et les dangers, à part de `fr.ts`. Aucun verdict, aucun degré de danger, aucun score. */
import { ASPECT_MIN_SLOPE } from "@/features/carte/relief/aspect";

const many = (count: number, one: string, more: string) => `${count} ${count > 1 ? more : one}`;

export const frTerrain = {
  stale: "La trace a changé depuis la lecture du terrain : ce qui avait été lu ne vaut plus. Relis-le.",
  readOn: (when: string) => `Lu ${when}.`,

  steepTotal: (count: number, length: string, slope: number) => `${many(count, "portion", "portions")} à ${slope}° ou plus, ${length} au total.`,
  altitude: (low: string, high: string) => (low === high ? `vers ${low}` : `entre ${low} et ${high}`),
  above: "Les pentes au-dessus et autour ne sont pas comptées. Une avalanche peut venir de plus haut.",
  noneSteep: (slope: number) => `Aucun point à ${slope}° ou plus relevé sous la trace. Le calcul ne regarde pas au-dessus.`,
  unread: (length: string) => `${length} de trace n’ont pas été lus : le relief y manque.`,
  noneSteepRead: (slope: number) => `Aucun point à ${slope}° ou plus relevé sur la partie lue sous la trace. Le calcul ne regarde pas au-dessus.`,
  slopesFailed: "Pentes non lues : le relief n’a pas répondu.",
  slopesTooWide: "Pentes non lues : la trace couvre une zone trop étendue pour être lue d’un coup.",
  slopesSourceShort: "Relief Mapterhorn, sans date publiée : un passage court et raide peut manquer.",
  sourceName: { ign: "IGN, BD TOPO®", suisse: "GLAMOS, inventaire suisse", "haut-adige": "province de Bolzano, inventaire du Haut-Adige" },
  outline: (source: "ign" | "suisse" | "haut-adige", year: number | null) => {
    if (source === "ign") return `IGN, BD TOPO®, ${year ? `fiche modifiée en ${year}, ` : ""}année du relevé non publiée`;
    if (source === "haut-adige") return "province de Bolzano, relevé en 2016 et 2017, contour simplifié à 25 m";
    return `GLAMOS, ${year ? `relevé en ${year}` : "année du relevé inconnue"}, contour simplifié à 25 m`;
  },
  noneCrossed: (sources: string[]) => `Aucun contour lu (${sources.join(", ")}) ne coupe la trace. Ça ne veut pas dire qu’il n’y a ni glace ni glacier sur le terrain.`,
  crossedNames: (names: string[]) => `Contour de glacier ou de névé traversé : ${names.join(", ")}.`,
  unnamed: "nom non publié",
  cut: (count: number, one: string, more: string) => `Liste coupée : ${many(count, one, more)} avec la sortie.`,
  cutCrossed: ["passage sur un contour n’est pas gardé", "passages sur des contours ne sont pas gardés"],
  border: (countries: string[]) => `Près de la frontière : si ta trace passe en ${countries.join(" ou en ")}, AlpiSafe n’y lit pas les contours de glacier.`,
  notRead: (sources: string[]) => `Contours pas lus : ${sources.join(", ")} n’a pas répondu.`,
  truncated: "La réponse de l’IGN est coupée : des glaciers peuvent manquer dans cette liste.",
  uncoveredShort: (length: string) => `Contours de glacier non disponibles sur ${length}.`,
  uncomparedShort: (length: string) => `Non comparé au bulletin sur ${length}.`,
  dateAdded: "Une date est notée depuis la lecture : relis le terrain pour la comparer au bulletin.",
  noBulletinShort: "Bulletin non croisé : aucun jour précis noté à la lecture.",
  otherDayShort: "Croisement fait pour un autre jour.",
  outsideShort: (sources: string) => `Bulletin reçu ne couvrant pas ce jour : ${sources}.`,
  treeline: "Le bulletin cite la limite de la forêt, que le relief ne donne pas : cette borne n’est pas évaluée.",
  none: "Aucun bulletin comparé pour ce secteur et ce jour. L’absence de bulletin n’est pas une absence de danger.",
  silent: (sources: string) => `Sans réponse : ${sources}. Le croisement est incomplet.`,
  unreadable: "Sans relief lisible, pas de croisement avec le bulletin.",
  matchedCount: (count: number) => `${many(count, "portion", "portions")} à environ ${ASPECT_MIN_SLOPE}° ou plus aux orientations et altitudes citées par le bulletin du jour.`,

  review: {
    title: "Terrain de la trace",
    drawn: "Tracé à la main : lu sous des lignes droites, pas sous un chemin.",
    limits: "Modèle de terrain, sous la trace seulement ; un contour a une date et ne dit rien des crevasses.",
    steepest: (slope: number) => `La plus forte lue : environ ${slope}°.`,
    truncated: "Liste des contours de l’IGN incomplète.",
  },
};
