/** Textes du catalogue Refuges & Abris. Les noms des lieux et les valeurs des sources ne sont jamais traduits. */
import type { Claim, ClaimField, Reliability, State, StateField } from "@/features/refuges/logique/catalogue/claims";
import type { OfficialRecord } from "@/features/refuges/logique/catalogue/officiel";
import type { Category, SourceId } from "@/features/refuges/logique/catalogue/structure";
import { readOpeningHours } from "@/features/refuges/logique/opening";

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

const SOURCES: Record<SourceId, string> = { osm: "OpenStreetMap", "refuges.info": "refuges.info" };

const FACTS: Record<Exclude<ClaimField, StateField> | "reservation", string> = {
  periodeHabituelle: "Période habituelle indiquée", espaceHiverExistant: "Local d’hiver signalé", capacite: "Capacité", capaciteHiver: "Places en hiver",
  eau: "Eau potable", reservationPossible: "Réservation possible", exploitant: "Exploitant", site: "Site du refuge", siteReservation: "Site de réservation",
  reservation: "Réservation", douche: "Douche", toilettes: "Toilettes", chauffage: "Poêle ou cheminée", matelas: "Matelas", repas: "Repas",
  electricite: "Électricité", fauteuil: "Accès en fauteuil",
};

const day = (value: string) => new Date(`${value}T12:00:00Z`).toLocaleDateString("fr-FR", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" }).replace(/^1 /, "1er ");
const number = (value: number) => value.toLocaleString("fr-FR");

/** La valeur d'une source telle qu'on la lit : les états ont leurs mots, le reste est repris. */
const valueOf = (claim: Claim) => {
  const state = VALUES[claim.field as StateField]?.[claim.value];
  if (state) return state;
  if (claim.value === "oui" || claim.value === "non") return claim.value === "oui" ? "Oui" : "Non";
  if (claim.field === "periodeHabituelle") return readOpeningHours(claim.value) ?? claim.value;
  return claim.field === "capacite" || claim.field === "capaciteHiver" ? `${claim.value} places` : claim.value;
};

/** Une date de modification chez la source n'est pas une vérification. */
const when = (claim: Claim) => {
  const dated = claim.confirmedOn ? `vérifié le ${day(claim.confirmedOn)} selon la source` : claim.sourceDate ? `fiche modifiée le ${day(claim.sourceDate)}` : "date inconnue";
  return `${SOURCES[claim.source]}, ${dated}`;
};

/** Textes de la page Refuges & Abris. */
export const catalogueTexts = {
  title: "Refuges & Abris",
  intro: "Refuges, cabanes, abris et bivouacs des Alpes et des Pyrénées, d’après OpenStreetMap.",
  noScript: "La carte, la liste et les fiches ont besoin de JavaScript.",
  loading: "Chargement du catalogue…",
  mapLoading: "Chargement de la carte…",
  noWebgl: "Ce navigateur ne peut pas afficher la carte. La liste dit la même chose.",
  mapDown: "Le fond de carte ne répond pas en entier. La liste reste complète.",
  failed: "Le catalogue n’a pas pu être chargé. La liste n’est pas vide : elle n’est pas lue.",
  retry: "Réessayer",
  zoomIn: "Zoomer",
  zoomOut: "Dézoomer",
  search: "Chercher un refuge ou un abri",
  searchHint: "Nom, sans souci des accents",
  filters: "Filtres",
  filtersActive: (count: number) => (count ? `${count} actif${count > 1 ? "s" : ""}` : "Type, pays, massif, altitude"),
  categories: "Type",
  country: "Pays",
  allCountries: "Tous les pays",
  countryName: (code: string) => new Intl.DisplayNames(["fr"], { type: "region" }).of(code) ?? code,
  massif: "Massif (France)",
  allMassifs: "Tous les massifs",
  altitudeMin: "Altitude minimale (m)",
  altitudeMax: "Altitude maximale (m)",
  winterRoom: "Local d’hiver signalé",
  winterRoomHint: "Signalé par la source : son existence, pas sa disponibilité. Un signalement sans date ou de plus de 2 ans est écarté ; le local peut exister quand même.",
  anyValue: "Peu importe",
  reliability: "Fiabilité",
  unknownStates: (known: StateField[]) => {
    const unknown = (["ouverture", "gardiennage", "espaceHiver"] as const).filter((field) => !known.includes(field)).map((field) => STATES[field].toLowerCase());
    if (!unknown.length) return "";
    const list = unknown.length > 1 ? `${unknown.slice(0, -1).join(", ")} et ${unknown.at(-1)}` : unknown[0];
    const [ending, verb] = unknown.length > 1 ? ["connus", "ne sont"] : [unknown[0] === "ouverture" ? "connue" : "connu", "n’est"];
    return `${list[0].toUpperCase()}${list.slice(1)} ${verb} ${ending} pour aucune structure aujourd’hui.`;
  },
  reset: "Effacer les filtres",
  aroundMe: "Autour de moi",
  locating: "Recherche de ta position…",
  forget: "Oublier ma position",
  positionNote: "Ta position sert à centrer la carte et à trier la liste. AlpiSafe ne l’envoie ni ne la garde ; les images de carte de la zone sont demandées aux services de cartes.",
  positionRefused: "Position refusée. Tu peux l’autoriser dans les réglages du navigateur, ou déplacer la carte et chercher par nom.",
  positionFailed: "Position introuvable pour le moment. Réessaie, ou déplace la carte.",
  you: "Ta position",
  inView: (count: number) => `${number(count)} dans la partie visible de la carte`,
  everywhere: (count: number) => `${number(count)} dans tout le catalogue`,
  unknownAltitude: (count: number) => `${number(count)} écartée${count > 1 ? "s" : ""} faute d’altitude connue.`,
  empty: "Aucune structure du catalogue ne répond à cette demande ici. Ce n’est pas la preuve qu’il n’y a rien sur place.",
  outside: "Le catalogue ne couvre pas cette zone : il porte sur les Alpes et les Pyrénées.",
  list: "Refuges et abris",
  more: "Afficher la suite",
  distance: (metres: number) => (metres < 1000 ? `${Math.round(metres / 10) * 10} m` : `${(metres / 1000).toLocaleString("fr-FR", { maximumFractionDigits: 1 })} km`) + " à vol d’oiseau",
  missing: "N’apparaît plus dans la source",
  back: "Revenir à la liste",
  opening: "Chargement de la fiche…",
  unknownSheet: "Cette fiche n’existe pas ou plus.",
  sheetFailed: "La fiche n’a pas pu être chargée.",
  otherNames: (names: string[]) => `Autres noms : ${names.join(", ")}`,
  coordinates: (lat: number, lng: number) => `${lat.toFixed(5)}, ${lng.toFixed(5)}`,
  statesTitle: "État",
  state: (field: StateField, state: State) => VALUES[field][state.value],
  lastKnownLabel: "Dernière information :",
  lastKnownSeveral: "Dernières informations, différentes selon les saisies :",
  severalSites: "Plusieurs sites indiqués",
  reunited: "Ancienne adresse : cette fiche réunit deux saisies du même lieu.",
  when,
  facts: FACTS,
  valueOf,
  unknown: "Inconnu",
  contradiction: "Les sources se contredisent",
  winterExists: "Cela ne dit pas qu’il est disponible.",
  services: "Services et équipements",
  confirmation: "Dernière confirmation",
  confirmedOn: (fields: ClaimField[], value: string) => {
    const names = new Set(fields.map((field) => FACTS[field as keyof typeof FACTS] ?? STATES[field as StateField]));
    return `${[...names].join(", ")} : vérifié le ${day(value)}, selon la source.`;
  },
  fromSource: "Valeurs reprises de la source, non vérifiées par AlpiSafe.",
  neverConfirmed: "Aucune confirmation datée.",
  sources: "Sources",
  sourceName: (source: SourceId) => SOURCES[source],
  reference: (modified: string | null, collected: string) => `${modified ? `fiche modifiée le ${day(modified)}, ` : ""}lue le ${day(collected)}`,
  missingSince: (value: string) => `Depuis le ${day(value)}, la source ne donne plus cette structure.`,
  date: day,
};

/** Les natures écrites en italien par les sources ; les autres sont reprises telles quelles. */
const NATURES: Record<string, string> = {
  "RIFUGIO ALPINO": "Refuge alpin", "RIFUGIO ESCURSIONISTICO": "Refuge de randonnée",
  BIVACCO: "Bivouac", Bivacco: "Bivouac", Casera: "Casera (bâtiment d’alpage)",
};

/** Bloc de la fiche sur les organismes publics. Leurs noms de lieux ne sont pas traduits. */
export const officialTexts = {
  title: "Selon les organismes publics",
  loading: "Lecture des listes…",
  none: "Aucune fiche des organismes publics lus n’est reliée à ce lieu. Leurs listes sont partielles : cela ne dit pas qu’il n’existe pas.",
  uncovered: "Aucune liste d’un organisme public n’est lue pour cette zone.",
  failed: "Les listes des organismes publics n’ont pas pu être lues.",
  nature: (record: OfficialRecord) =>
    record.source === "swisstopo" ? "Listé parmi les hébergements d’hiver" : NATURES[record.nature] ?? record.nature,
  natureNote: (record: OfficialRecord) =>
    record.source === "swisstopo" ? "Cela ne dit pas s’il est ouvert."
      : record.nature === "Refuge gardé" ? "C’est le classement du bâtiment par l’IGN, pas la présence d’un gardien aujourd’hui."
      : "",
  altitude: (metres: number) => `altitude ${metres.toLocaleString("fr-FR")} m`,
  distance: (metres: number) => `${metres.toLocaleString("fr-FR")} m d’écart de position`,
  date: (record: OfficialRecord) => {
    const date = day(record.date);
    if (record.source === "swisstopo") return `Liste du ${date}.`;
    if (record.source === "venetie") return `Données créées le ${date}.`;
    if (record.source === "trente") return `Données du ${date}.`;
    return record.confirmedOn ? `Confirmé par l’IGN le ${day(record.confirmedOn)}.` : `Sans date de confirmation. Édition des données du ${date}.`;
  },
  unusable: "Indiqué inutilisable au 31/12/2018 par la région. Information ancienne, à vérifier.",
  sacSheet: "Fiche du Club Alpin Suisse",
  credits: "Selon les organismes publics :",
};
