/** Bloc « Routes et cols près du départ » : ce que les gestionnaires ont publié, jamais l'état d'une route. */
import { RADIUS_KM, type NatureKey } from "@/features/routes-et-cols/logique/events";
import type { Period } from "@/features/routes-et-cols/logique/ign";
import type { Month, Reading } from "@/features/routes-et-cols/logique/osm-cols";

const MONTHS = ["janvier", "février", "mars", "avril", "mai", "juin", "juillet", "août", "septembre", "octobre", "novembre", "décembre"];
const dayOfMonth = (day: number, month: number) => `${day === 1 ? "1er" : day} ${MONTHS[month - 1]}`;

/** « M12D1 » ou « 01/07 » ; tout autre texte de l'IGN est repris tel quel. */
function date(value: string) {
  const coded = /^M(\d{1,2})(?:D(\d{1,2}))?$/.exec(value);
  const slashed = /^(\d{2})\/(\d{2})$/.exec(value);
  const [day, month] = coded ? [Number(coded[2] ?? 0), Number(coded[1])] : slashed ? [Number(slashed[1]), Number(slashed[2])] : [0, 0];
  if (month < 1 || month > 12) return value;
  return day ? dayOfMonth(day, month) : MONTHS[month - 1];
}

const of = (word: string) => (/^[ao]/.test(word) ? `d’${word}` : `de ${word}`);

function range(from: string, to: string) {
  const [start, end] = [date(from), date(to)];
  if (MONTHS.includes(start)) return `${of(start)} à ${end}`;
  // « 1er avril » prend « du … au » ; une heure ou un jour de semaine, « de … à ».
  return /^\d(?!\d?h)/.test(start) ? `du ${start} au ${end}` : `de ${start} à ${end}`;
}

/** Codes de jours et d'heures de l'IGN (« J6-J7 », « H09h30-H18h30 ») : repris tels quels, jamais interprétés. */
function named({ cycle, periode, debut, fin }: Period) {
  const dates = debut && fin ? range(debut, fin) : null;
  if (periode && /^[HJ]\d/.test(periode)) return [cycle?.toLowerCase(), `${periode} (code de l’IGN)`, dates].filter(Boolean).join(", ");
  const coded = /^(M\d+D?\d*)-(M\d+D?\d*)$/.exec(periode ?? "");
  const name = (coded ? cycle : periode ?? cycle)?.toLowerCase();
  if (coded) return `${name ?? "période"}, ${range(coded[1], coded[2])}`;
  if (dates) return `${name ?? "période"}, ${dates}`;
  if (name === "hiver") return "hiver, dates non précisées";
  return name ?? "période non précisée";
}

const period = (read: Period) => (read.activite ? `${named(read)} (${read.activite})` : named(read));

const natures: Record<NatureKey, string> = {
  winterClosed: "Fermeture hivernale", closed: "Route fermée ou coupée", nightClosed: "Fermeture de nuit", laneClosed: "Voie fermée",
  alternating: "Circulation en alternat", contraflow: "Circulation à double sens sur une chaussée", narrowed: "Voies rétrécies",
  weight: "Limite de poids", detour: "Déviation", entryClosed: "Entrée fermée", exitClosed: "Sortie fermée", speed: "Vitesse limitée",
  works: "Travaux", stoppedVehicle: "Véhicule immobilisé", accident: "Accident", snowBlocked: "Neige sur la route, passage impossible",
  weather: "Conditions météo sur la route", rockfall: "Éboulement", subsidence: "Affaissement", surface: "Chaussée abîmée",
  obstacle: "Obstacle sur la route", animals: "Animaux sur la route", overtaking: "Interdiction de dépasser", event: "Manifestation",
  pass: "Col ou route de montagne", severalPasses: "État de plusieurs cols", roadState: "État de la route", restriction: "Restriction de circulation",
  hindrance: "Gêne à la circulation", other: "Mesure de circulation",
};

const monthDay = ({ month, day }: Month) => (day ? dayOfMonth(day, month) : MONTHS[month - 1]);
const span = (from: Month, to: Month) => (from.day ? `du ${monthDay(from)} au ${monthDay(to)}` : `${of(monthDay(from))} à ${monthDay(to)}`);

/** Clés d'OpenStreetMap : `access` vaut pour tous, les autres pour les véhicules. */
const WHO: Record<string, string> = { access: "accès interdit", vehicle: "interdit aux véhicules, vélos compris,", motor_vehicle: "interdit aux véhicules à moteur", motorcar: "interdit aux voitures" };

function declaration(key: string, read: Reading | null) {
  if (!read) return "Forme non interprétée";
  if (read.kind === "seasonal") return "Route déclarée saisonnière, sans dates";
  if (read.kind === "unploughed") return "Déclarée non déneigée dans OpenStreetMap";
  const said = `${WHO[key.split(":")[0]]} ${read.kind === "winter" ? "en hiver (mois non précisés)" : span(read.from, read.to)}`;
  return said.charAt(0).toUpperCase() + said.slice(1);
}

/** Valeurs vues dans le fichier de Navarre ; toute autre reste en espagnol. */
const SPANISH: Record<string, string> = {
  "Carretera cortada": "route coupée", "Carril izquierdo cerrado": "voie de gauche fermée", "Carril central cortado": "voie centrale coupée",
  "Ramal cortado": "bretelle coupée", "Desvío del tráfico": "déviation", "Afección en la calzada": "gêne sur la chaussée",
  "Baipás": "circulation basculée sur une chaussée", "Corte carril móvil": "voie coupée par un chantier mobile", "Meteorológicas": "météo", "Obras": "travaux", "OBRAS": "travaux",
  "NIEVE EN CALZADA": "neige sur la chaussée",
};

export const frRoutes = {
  title: "Routes et cols",
  intro: `Événements publiés à moins de ${RADIUS_KM} km du départ, à vol d’oiseau (rayon choisi par AlpiSafe). Ce que les gestionnaires ont publié, pas l’état des routes.`,
  sent: {
    france: "Au clic : AlpiSafe lit le fichier national de Bison Futé sans recevoir ton point, et ton navigateur envoie à l’IGN un rectangle d’environ 60 km autour du départ, arrondi à environ 1 km.",
    bolzano: "Au clic, ton navigateur lit les annonces de toute la province de Bolzano chez Open Data Hub : aucun point ne part.",
    navarre: "AlpiSafe lit par son serveur le fichier de toute la Navarre : aucun point ne part.",
    osm: "Pour les restrictions déclarées dans OpenStreetMap, AlpiSafe charge un fichier préparé à l’avance et cherche sur ton appareil : aucun point ne part.",
  },
  outside: "AlpiSafe ne lit aucune source routière pour ce secteur. Ça ne dit rien sur les routes.",
  search: "Chercher les événements routiers",
  asking: "Lecture des sources…",
  failed: "La recherche n’a pas pu se charger. Réessaie.",
  bison: {
    title: "Événements publiés par Bison Futé",
    from: (at: string) => `Routes nationales non concédées, et quelques routes départementales. Fichier du ${at}. Ni les autoroutes concédées, ni la plupart des routes départementales et communales.`,
    old: "Fichier ancien (plus de 2 h) : la situation a pu changer.",
    hidden: "Fichier de plus de 6 h : la liste n’est pas affichée. Lis Bison Futé directement.",
    failed: "Bison Futé n’a pas répondu.",
    credit: "Bison Futé et directions des routes, Licence Ouverte 2.0.",
  },
  bolzano: {
    title: "Annonces de la province de Bolzano",
    note: "Textes de l’émetteur, en italien ou en allemand. Les annonces sur les pistes cyclables ne sont pas reprises.",
    none: "Aucune annonce reprise ici. Ça ne veut pas dire que la route est ouverte.",
    failed: "Les annonces de la province de Bolzano n’ont pas répondu.",
    emitter: "Province autonome de Bolzano",
    credit: "Province autonome de Bolzano, par Open Data Hub, CC0.",
  },
  ign: {
    title: "Fermetures saisonnières habituelles (IGN)",
    intro: "Ce que la carte de l’IGN note d’une année sur l’autre, souvent sans date. Pas l’état du jour. Une route absente de cette liste peut fermer l’hiver.",
    none: "Aucune fermeture saisonnière notée ici. Ça ne veut pas dire que la route est ouverte.",
    failed: "L’IGN n’a pas répondu.",
    truncated: "Réponse de l’IGN coupée : des tronçons manquent.",
    unnamed: "Route sans numéro",
    modified: (day: string) => `Tronçon modifié le ${day}`,
    credit: "IGN, BD TOPO, Licence Ouverte 2.0.",
  },
  navarre: {
    title: "Incidents publiés par la Navarre",
    stamp: (updated: string | null, read: string) => `${updated ? `Date et heure écrites dans le fichier : ${updated} (fuseau non précisé).` : "Heure du fichier illisible."} Lu par AlpiSafe le ${read}. Textes de l’émetteur, en espagnol. Lis-les : une « route coupée » peut ne viser que certains véhicules.`,
    old: "Fichier ancien (plus d’un jour) : la situation a pu changer.",
    /** `null` : valeur sans traduction connue. */
    term: (value: string): string | null => SPANISH[value] ?? null,
    none: `Rien de publié dans ce fichier à moins de ${RADIUS_KM} km du départ.`,
    limit: "Ça ne veut pas dire que la route est ouverte.",
    absent: "Une route absente de cette liste peut quand même être fermée.",
    unlocated: (count: number) => (count === 1 ? `1 annonce sans position n’est pas affichée : elle peut être à moins de ${RADIUS_KM} km du départ.` : `${count} annonces sans position ne sont pas affichées : certaines peuvent être à moins de ${RADIUS_KM} km du départ.`),
    failed: "La Navarre n’a pas répondu.",
    credit: "Fuente de los datos: Gobierno de Navarra. Positions converties, valeurs traduites et tri par AlpiSafe.",
    licence: "https://creativecommons.org/licenses/by/4.0/deed.fr",
  },
  osm: {
    title: "Restrictions saisonnières déclarées (OpenStreetMap)",
    only: `Restrictions saisonnières que des contributeurs d’OpenStreetMap déclarent à moins de ${RADIUS_KM} km du départ, à vol d’oiseau (rayon choisi par AlpiSafe). Ce n’est pas ton trajet : une route listée peut ne pas te concerner, et la tienne peut fermer plus loin. Pas l’état des routes.`,
    notYourRoute: "Ce n’est pas ton trajet : une route listée peut ne pas te concerner, et la tienne peut fermer plus loin.",
    nearby: "Mention relevée sur une route à moins de 1,5 km du col.",
    search: "Chercher les restrictions déclarées",
    intro: (date: string | null) => `Saisi par des contributeurs d’OpenStreetMap, parfois depuis longtemps. Pas l’état du jour. ${date ? `Copie de la base du ${date}.` : "Date de la base non donnée."}`,
    old: "Ce fichier a plus de 12 mois : les déclarations ont pu changer.",
    none: `Aucune restriction saisonnière trouvée dans OpenStreetMap à moins de ${RADIUS_KM} km du départ. Ça ne veut pas dire que la route est ouverte.`,
    partial: `Une partie du rayon de ${RADIUS_KM} km sort de la zone couverte par le fichier : elle n’a pas été cherchée.`,
    unnamed: (count: number) => `${count} tronçons sans nom ni numéro`,
    nearest: (distance: string) => `le plus proche à ${distance} du départ à vol d’oiseau`,
    frenchSide: "Le côté français n’est pas repris ici : voir les fermetures de l’IGN.",
    limit: "Une route sans mention peut fermer l’hiver : le 28/12/2026, le Port de Larrau (D26, NA-2011) n’en portait aucune dans OpenStreetMap, alors que la Navarre l’annonçait coupé, comme chaque hiver. Les mois et les jours sont saisis par des contributeurs : ce ne sont pas des dates de fermeture ni de réouverture. Une mention peut ne valoir que pour un tronçon. Les horaires et les fermetures de nuit ne sont pas repris. Les pistes et les voies de desserte ne sont pas cherchées. Une barrière peut être fermée après une chute de neige, même hors des mois indiqués.",
    failed: "Le fichier des restrictions déclarées n’a pas chargé.",
    credit: "© les contributeurs d’OpenStreetMap, ODbL.",
    declaration,
  },
  none: "Rien de publié ici dans ce flux. Ça ne veut pas dire que la route est ouverte : beaucoup de routes de col sont gérées par les départements.",
  winter: "Fermeture hivernale publiée. La date de réouverture est prévisionnelle.",
  planned: "Prévu",
  distance: (distance: string) => `à ${distance} du départ à vol d’oiseau`,
  unknownRoad: "Route non précisée",
  from: (day: string) => `à partir du ${day}`,
  since: (day: string) => `depuis le ${day}`,
  until: (day: string) => `jusqu’au ${day}`,
  noEnd: "sans date de fin publiée",
  published: (at: string) => `Publié le ${at}`,
  changed: (at: string) => `Modifié le ${at}`,
  more: (count: number) => (count === 1 ? "Voir l’autre" : `Voir les ${count} autres`),
  summary: {
    events: (count: number) => `Bison Futé : ${count === 0 ? "rien de publié à moins de 30 km" : `${count} ${count === 1 ? "événement" : "événements"}`}`,
    announcements: (count: number) => `Province de Bolzano : ${count === 0 ? "aucune annonce reprise ici" : `${count} ${count === 1 ? "annonce" : "annonces"}`}`,
    old: ", fichier ancien",
    partial: ", rayon cherché en partie",
    unlocated: (count: number) => `, ${count} ${count === 1 ? "annonce" : "annonces"} sans position`,
    hidden: "Bison Futé : liste non affichée, fichier de plus de 6 h",
    failed: (source: string) => `${source} : pas de réponse`,
    closures: (count: number) => `IGN : ${count === 0 ? "aucune fermeture saisonnière notée" : `${count} ${count === 1 ? "fermeture saisonnière" : "fermetures saisonnières"}`}`,
    empty: "Ça ne veut pas dire que la route est ouverte",
    navarreLines: (count: number) => `Navarre : ${count === 0 ? "rien de publié à moins de 30 km" : `${count} ${count === 1 ? "incident" : "incidents"}`}`,
    declared: (count: number) => `OpenStreetMap : ${count === 0 ? "aucune restriction saisonnière trouvée" : `${count} ${count === 1 ? "ligne de restriction saisonnière déclarée" : "lignes de restrictions saisonnières déclarées"}`}`,
    bison: "Bison Futé",
    bolzano: "Province de Bolzano",
    navarre: "Navarre",
    osm: "OpenStreetMap",
    ign: "IGN",
  },
  natures,
  period,
  always: "Une route de montagne peut fermer à tout moment, y compris pour des avalanches. Vérifie auprès de son gestionnaire.",
  elsewhere: "Les routes de col dépendent souvent du département : cherche son site d’information routière.",
  links: {
    france: { label: "Bison Futé", href: "https://www.bison-fute.gouv.fr/" },
    departments: {
      savoie: { label: "Routes de Savoie", href: "https://savoie-route.fr/" },
      hauteSavoie: { label: "Routes de Haute-Savoie", href: "https://www.inforoute74.fr/" },
      isere: { label: "Routes de l’Isère", href: "https://itinisere.fr/" },
      hautesAlpes: { label: "Routes des Hautes-Alpes", href: "https://inforoute.hautes-alpes.fr/" },
    },
    bolzano: { label: "Circulation dans la province de Bolzano", href: "https://traffico.provincia.bz.it/" },
    navarre: { label: "État des routes de Navarre (jeu de données)", href: "https://datosabiertos.navarra.es/dataset/informaci-n-sobre-el-estado-de-las-carreteras-de-navarra" },
    switzerland: { label: "Cols suisses (TCS)", href: "https://www.tcs.ch/fr/tools/inforoute-situation-trafic/cols-en-suisse.php" },
  },
};

/** La même recherche faite depuis le lieu de la sortie, faute de trace : seuls les textes qui disaient « du départ » changent. */
export const frRoutesPlace: typeof frRoutes = {
  ...frRoutes,
  intro: `Événements publiés à moins de ${RADIUS_KM} km du lieu, à vol d’oiseau (rayon choisi par AlpiSafe), pas le long de ta route : ton accès peut fermer plus loin. Ce que les gestionnaires ont publié, pas l’état des routes.`,
  sent: {
    ...frRoutes.sent,
    france: "Au clic : AlpiSafe lit le fichier national de Bison Futé sans recevoir ton point, et ton navigateur envoie à l’IGN un rectangle d’environ 60 km autour du lieu, arrondi à environ 1 km.",
  },
  distance: (distance: string) => `à ${distance} du lieu à vol d’oiseau`,
  navarre: {
    ...frRoutes.navarre,
    none: `Rien de publié dans ce fichier à moins de ${RADIUS_KM} km du lieu.`,
    unlocated: (count: number) => (count === 1 ? `1 annonce sans position n’est pas affichée : elle peut être à moins de ${RADIUS_KM} km du lieu.` : `${count} annonces sans position ne sont pas affichées : certaines peuvent être à moins de ${RADIUS_KM} km du lieu.`),
  },
  osm: {
    ...frRoutes.osm,
    only: `Restrictions saisonnières que des contributeurs d’OpenStreetMap déclarent à moins de ${RADIUS_KM} km du lieu, à vol d’oiseau (rayon choisi par AlpiSafe). Ce n’est pas ton trajet : une route listée peut ne pas te concerner, et la tienne peut fermer plus loin. Pas l’état des routes.`,
    nearest: (distance: string) => `le plus proche à ${distance} du lieu à vol d’oiseau`,
    none: `Aucune restriction saisonnière trouvée dans OpenStreetMap à moins de ${RADIUS_KM} km du lieu. Ça ne veut pas dire que la route est ouverte.`,
  },
};

/** Ce que Préparer dit avant la recherche, quand elle part du lieu. */
export const frRoutesPrep = {
  noTrack: "Sans trace, la recherche part du lieu de ta sortie, pas de ton départ.",
  otherSide: "Ton accès peut passer par une autre vallée ou un autre pays, pas toujours lu ici.",
  massif: "Tu as choisi un massif entier : la recherche part de son centre approximatif. Des routes d’accès, sur ses bords ou un autre versant, peuvent manquer.",
};
