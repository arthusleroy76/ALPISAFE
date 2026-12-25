/** Textes du catalogue Refuges & Abris. Les noms des lieux et les valeurs des sources ne sont jamais traduits. */
import type { Reliability, StateField } from "@/features/refuges/logique/catalogue/claims";
import type { Category } from "@/features/refuges/logique/catalogue/structure";

const STATES = {
  ouverture: "Ouverture", gardiennage: "Gardiennage", presence: "Présence du gardien",
  espaceHiver: "Espace hiver", reservation: "Réservation", acces: "Accès",
} satisfies Record<StateField, string>;

const VALUES: Record<StateField, Record<string, string>> = {
  ouverture: { ouvert: "Ouvert", ferme: "Fermé", inconnu: "Inconnue" },
  gardiennage: { garde: "Gardé", "non-garde": "Non gardé", inconnu: "Inconnu" },
  presence: { present: "Présent", absent: "Absent", inconnu: "Inconnue" },
  espaceHiver: { disponible: "Disponible", indisponible: "Indisponible", inconnu: "Inconnu" },
  reservation: { obligatoire: "Obligatoire", conseillee: "Conseillée", "non-necessaire": "Non nécessaire", inconnu: "Inconnue" },
  acces: { normal: "Normal", restreint: "Restreint", perturbe: "Perturbé", inconnu: "Inconnu" },
};

const RELIABILITY = {
  confirme: "Confirmé", declare: "Déclaré", "a-actualiser": "À actualiser", signalement: "Signalement en cours", inconnu: "Aucune information",
} satisfies Record<Reliability, string>;

const CATEGORIES = { refuge: "Refuge", cabane: "Cabane", abri: "Abri", bivouac: "Bivouac", autre: "Autre" } satisfies Record<Category, string>;

/** Partagé par la page Refuges & Abris et par Préparer. */
export const refugeLabels = {
  states: STATES,
  values: VALUES,
  reliability: RELIABILITY,
  categories: CATEGORIES,
  unnamed: (category: Category) => `${CATEGORIES[category]} sans nom`,
  altitude: (metres: number | null) => (metres === null ? "Altitude inconnue" : `${metres.toLocaleString("fr-FR")} m`),
  notRescue: "Un refuge ou un abri n’est jamais une solution de secours garantie : il peut être fermé, plein ou inaccessible.",
  credit: (day: string | null) => `© les contributeurs d’OpenStreetMap, ODbL${day ? `, données du ${day}` : ""}.`,
  sheet: "Voir la fiche",
  sheetHref: (id: string) => `/fr/refuges?fiche=${id}`,
};
