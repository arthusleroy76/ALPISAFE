/** Textes des itinéraires en ligne que la page hors ligne n'affiche pas : hors de `fr.ts`, chargé partout. */
export const frRoutesRecherche = {
  title: "Itinéraires en ligne",
  lead: "Écrits par des contributeurs, non vérifiés par AlpiSafe.",
  sent: (sources: string, viaServer: boolean) =>
    `Quand tu lances la recherche, un rectangle autour du centre part chez ${sources}, jamais ta trace ; ouvrir une fiche leur envoie son numéro.${viaServer ? " camptocamp passe par le serveur d’AlpiSafe." : ""}`,
  activity: "Activité cherchée",
  all: "Toutes",
  osmHikingOnly: "OpenStreetMap n’est pas demandé pour cette activité.",
  around: "Chercher les itinéraires autour du centre de la carte",
  /** Action posée sur la carte : elle n'apparaît qu'une fois le cadrage changé. */
  zone: "Rechercher dans cette zone",
  zoneTitle: "Itinéraires en ligne dans la zone",
  zoneIdle: "Déplace ou zoome la carte : « Rechercher dans cette zone » apparaît dessus. Tu peux aussi chercher un nom en haut.",
  allActivities: "Voir toutes les activités",
  filtered: (activity: string) => `Liste limitée à : ${activity}. D’autres itinéraires de la zone peuvent manquer.`,
  backToResults: "Revenir aux résultats",
  asking: "Demande des itinéraires…",
  list: "Itinéraires trouvés",
  close: "Fermer la fiche",
  missing: { c2c: "camptocamp n’a pas répondu, ou sa réponse est illisible : ses itinéraires manquent à la liste.", osm: "OpenStreetMap n’a pas répondu, ou sa réponse est illisible : ses sentiers manquent à la liste.", ch: "geo.admin.ch n’a pas répondu, ou sa réponse est illisible : les itinéraires de La Suisse à pied manquent à la liste." },
  busy: { c2c: "Trop de demandes vers camptocamp à la fois : ses itinéraires manquent à la liste. Patiente une minute, puis réessaie.", osm: "Le serveur OpenStreetMap est saturé, réessaie dans un moment. Ses sentiers manquent à la liste.", ch: "geo.admin.ch reçoit trop de demandes : les itinéraires de La Suisse à pied manquent à la liste. Réessaie dans un moment." },
  pendingSource: (source: string) => `${source} : réponse attendue…`,
  lateAdded: (count: number) => `${count} ${count > 1 ? "itinéraires ajoutés" : "itinéraire ajouté"} à la fin de la liste, hors du classement par distance.`,
  publicCredit: (credit: string) => `© ${credit}.`,
  retry: "Réessayer",
  distance: (value: string) => `à ${value} du centre`,
  noPosition: "position inconnue",
  heightDiff: (value: string) => `dénivelé positif ${value}`,
  elevationMax: (value: string) => `altitude la plus haute ${value}`,
  /** Formes courtes de la liste ; la fiche garde les mots entiers. */
  heightDiffShort: (value: string) => `D+ ${value}`,
  elevationMaxShort: (value: string) => `point haut ${value}`,
  distanceShort: (value: string) => `à ${value}`,
  noTrace: "sans tracé",
  /** Activités de camptocamp, dans ses mots. */
  activities: {
    hiking: "randonnée", snowshoeing: "raquettes", mountain_climbing: "rocher haute montagne", snow_ice_mixed: "neige, glace, mixte",
    ice_climbing: "cascade de glace", skitouring: "ski de randonnée", rock_climbing: "escalade", via_ferrata: "via ferrata", mountain_biking: "VTT",
  } as Record<string, string>,
  /** Seulement les sources branchées : une source coupée n'est pas citée. */
  credit: (sources: Array<"c2c" | "osm" | "osm-way" | "ch" | "off">) => {
    const credits = { c2c: "© contributeurs de camptocamp.org (CC BY-SA)", osm: "© contributeurs OpenStreetMap (ODbL)", "osm-way": "© contributeurs OpenStreetMap (ODbL)", ch: "© OFROU, cantons, SuisseMobile (Opendata BY)", off: "sentiers publiés par des organismes publics (attribution sur chaque fiche)" };
    return `Listes : ${[...new Set(sources.map((source) => credits[source]))].join(" et ")}.`;
  },
  back: "Revenir à la liste",
  sheetAsking: "Demande de la fiche…",
  sheetFailed: "La fiche n’a pas pu être lue. Reviens à la liste et réessaie, ou ouvre-la chez sa source.",
  sheetBusy: { c2c: "Trop de demandes vers camptocamp à la fois : patiente une minute, puis réessaie.", osm: "Le serveur OpenStreetMap est saturé, réessaie dans un moment." },
  copies: (count: number) => `${count} ${count > 1 ? "tracés OpenStreetMap recopiés de camptocamp sont masqués" : "tracé OpenStreetMap recopié de camptocamp est masqué"}.`,
  unloaded: "La recherche n’a pas pu se charger, rien n’a été envoyé.",
  waysCut: "Via ferrata et traces de ski d’OpenStreetMap : il y en a plus que la liste n’en montre. Déplace la carte pour chercher ailleurs.",
  noTraceSheet: { c2c: "Aucun tracé fourni : camptocamp n’a pas de tracé détaillé pour cet itinéraire. Rien n’est dessiné sur la carte.", osm: "Aucun tracé dans la zone cherchée : aucun chemin de ce sentier n’y passe. Rien n’est dessiné sur la carte." },
  /** Fiche sans tracé : ce qui reste possible, sans géométrie inventée. */
  noTraceNext: "Lis l’itinéraire chez sa source. Avec ton propre GPX, l’horaire, les points de passage et le demi-tour se préparent ici ; la météo d’un point se demande sans tracé.",
  importGpx: "Importer un GPX",
  sheetSource: { c2c: "Voir ou corriger sur camptocamp (nouvel onglet)", osm: "Voir la relation source sur OpenStreetMap (nouvel onglet)" },
  newTab: (label: string) => `${label} (nouvel onglet)`,
  preview: "Voir sur la carte",
  load: "Ouvrir cet itinéraire",
  replace: "Remplacer ma trace",
  replaceNote: "la préparation en cours repart de zéro ; « En variante » la garde",
  variant: "En variante",
  loading: "Lecture des altitudes du relief pour ce tracé…",
  gradesReminder: (grades: string) => `camptocamp indique : ${grades}. Rien n’est rempli à ta place : vérifie, puis recopie ce que tu retiens.`,
  /** Filtres sur les résultats chargés : ils répètent ce que la source écrit, sans note ni « adapté à ton niveau ». */
  filters: {
    legend: "Filtrer les résultats",
    note: "Ces filtres reprennent ce que chaque source écrit, rien de plus. Une cotation ne dit rien des conditions du jour : neige, météo, danger d’avalanche.",
    activity: "Activité de l’itinéraire",
    all: "Toutes",
    scale: "Échelle de cotation",
    noScale: "Aucune",
    gradeFrom: "Cotation de",
    gradeTo: "Cotation jusqu’à",
    noBound: "Sans borne",
    diffUpMin: "Dénivelé positif minimum (m)",
    diffUpMax: "Dénivelé positif maximum (m)",
    elevationMin: "Altitude maximale minimum (m)",
    elevationMax: "Altitude maximale maximum (m)",
    /** Ce que la source ne donne pas, par critère. */
    lacks: {
      activity: "sans activité",
      grade: (scale: string) => `sans cotation « ${scale} »`,
      diffUp: "sans dénivelé",
      elevationMax: "sans altitude maximale",
    },
    showMissing: (what: string, count: number) => `Montrer aussi les itinéraires ${what} dans la source : ${count}`,
    reset: "Réinitialiser les filtres",
    /** Résumé du bouton replié : l'état de la liste, sans jugement. */
    summary: (shown: number, total: number, active: number) =>
      `${shown} ${shown > 1 ? "affichés" : "affiché"} sur ${total}${active > 0 ? ` · ${active} ${active > 1 ? "filtres actifs" : "filtre actif"}` : ""}`,
    count: (shown: number, total: number) => `${shown} ${shown > 1 ? "affichés" : "affiché"} sur ${total} après filtres.`,
    none: (total: number) => `Aucun des ${total} itinéraires ne correspond à tes filtres : élargis-les ou réinitialise-les.`,
  },
  /** Ligne de la page Sources : Skitour est un lien, pas une source lue. */
  skitourSource: {
    use: "Lien seulement, dans la fiche d’un itinéraire de ski de randonnée, vers la page publique des sorties de Skitour. AlpiSafe ne lit rien de ce site pour les retours : ni sorties, ni dates, ni textes",
    provider: "Skitour",
    licence: "Rien n’est repris (topos CC BY-SA 4.0, sorties et photos CC BY-NC-ND 4.0) ; seul un lien vers une page publique",
  },
  /** Retours récents : liens seulement, AlpiSafe ne lit ni sorties ni dates de sorties. */
  returns: {
    title: "Retours récents",
    unread: "AlpiSafe ne lit pas les retours : regarde la date du dernier sur la source.",
    c2c: "Sorties récentes de cet itinéraire sur camptocamp",
    skitour: "Page des sorties de Skitour : cherche ensuite le sommet dans son moteur de recherche",
  },
} as const;
