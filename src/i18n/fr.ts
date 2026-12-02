import type { GpxErrorCode } from "@/domain/gpx/parse";
import type { GpxWarningCode } from "@/domain/gpx/types";
import type { FallbackReason } from "@/domain/map/basemap";
import type { ActivityId } from "@/domain/outing/rating";
import type { HutArea } from "@/domain/refuges/refuges";
import type { QueryProblem, SearchSource } from "@/domain/search/places";

/** Textes de l'interface. Ton « partenaire de cordée » : voir `docs/tone-of-voice.md`. */
export const fr = {
  brand: "AlpiSafe",
  basemaps: { ign: "IGN topo", "topo-alpes": "Topo Alpes" } as const,
  fallback: {
    "outside-coverage": "L'IGN ne couvre pas cette zone : Topo Alpes prend le relais, l'IGN revient en France.",
    unavailable: "Le service IGN ne répond pas : Topo Alpes prend le relais.",
    disabled: "L'IGN n'est pas configuré sur cette installation : Topo Alpes est affiché.",
  } satisfies Record<FallbackReason, string>,
  slopes: {
    zoom: "Les pentes s’affichent à partir du zoom 10,5 : zoome pour les lire.",
    "outside-coverage": "Pentes : France seulement. Ici, l’absence de couleur ne veut rien dire.",
    incomplete: "Des images des pentes n’ont pas chargé : un vide ne veut rien dire. Vérifie ta connexion.",
  },
  avalanche: {
    title: "Bulletin d’avalanche",
    scope: "Suisse et Liechtenstein seulement, bulletin officiel du SLF. La demande ne contient pas le point : la zone est cherchée sur ton appareil.",
    asking: "Demande du bulletin…",
    failed: "Bulletin indisponible : le service ne répond pas, ou sa réponse est illisible. Lis-le directement sur le site du SLF.",
    none: "Aucun bulletin en cours n’a été reçu du SLF. Cela ne dit rien du danger : vérifie sur son site.",
    outside: "Aucun bulletin du SLF ne couvre ce point. Cela ne dit rien du danger : lis le bulletin du service officiel du pays concerné.",
    expired: "Le dernier bulletin reçu pour cette zone n’est plus valable : AlpiSafe n’affiche pas son contenu.",
    upcoming: "Ce bulletin n’est pas encore en vigueur : regarde ses dates.",
    noRating: "Aucun degré de danger publié pour cette zone.",
    regional: "Le degré vaut pour toute la zone, pas d’une pente en particulier. Un degré faible n’est pas un feu vert.",
  },
  weather: {
    title: "Météo d’un point",
    choose: "Touche la carte pour poser le point, ou prends le centre de la partie visible.",
    sent: "Quand tu demandes la prévision, ces coordonnées partent chez Open-Meteo (Suisse), avec l’adresse de connexion comme toute requête web. Ni ta trace ni ta position ne sont jointes.",
    asking: "Demande en cours…",
    busy: "Trop de demandes pour le service météo gratuit. Attends un moment avant de recommencer.",
    failed: "Le service météo ne répond pas, ou sa réponse est illisible : aucune prévision à afficher. Vérifie ta connexion et recommence, ou lis un bulletin officiel.",
    previous: "La prévision affichée est celle du point précédent : demande-la pour le nouveau point.",
    stale: "Cette prévision a été demandée il y a plus de trois heures : redemande-la avant de t’y fier.",
    over: "Cette prévision est dépassée : plus aucune de ses heures n’est à venir.",
    forecastTitle: "Prévision, pas une mesure",
    limits: "Un calcul de modèle sur une maille de quelques kilomètres : ce n’est pas une mesure sur une crête, et pas un feu vert. Il ne dit rien de l’état de la neige ni du danger d’avalanche : lis le bulletin.",
    legend: "Température à 2 m ; 0 °C : altitude de l’isotherme au-dessus du niveau de la mer. Vent à 10 m, d’où il vient ; « raf. » : rafale maximale de l’heure précédente. Précipitations et neige fraîche : cumul de l’heure précédente. « n. f. » : non fourni, rien n’est complété.",
    modelsTitle: "Modèles et mise à jour",
    models: "Modèles du service météo allemand (Deutscher Wetterdienst), assemblés par Open-Meteo : le plus fin disponible sert en premier, sans que le service dise lequel pour chaque heure. Pour ICON-EU et ICON mondial, au-delà de 78 heures, des valeurs calculées toutes les trois heures sont interpolées heure par heure.",
  },
  terrainDown: "Le relief ne se charge pas : la carte reste en 2D. Ta trace et son profil sont conservés.",
  noWebgl: "Ce navigateur ne peut pas dessiner la carte (WebGL 2 indisponible). Tu peux quand même importer ta trace et lire son profil.",
  mapDataSlow: "Une partie des données de la carte ne répond pas. Vérifie ta connexion.",
  privacy: "Ton fichier reste sur ton appareil : AlpiSafe ne l'envoie nulle part. La carte, elle, demande aux fournisseurs les images de la zone affichée.",
  imported: "Ta trace est sur la carte. Regarde le profil et repère les endroits où tu veux vérifier les conditions.",
  demoNotice: "Trace fictive de démonstration : une boucle géométrique qui ne suit aucun chemin. Ne l'utilise pas pour une sortie.",
  outing: {
    empty: "Importe d’abord une trace : l’horaire et la préparation de la sortie partent d’elle.",
  },
  steps: {
    gapsTitle: "À renseigner ici",
    gapsNote: "Une étape sans manque ne dit rien du danger de ta sortie : AlpiSafe ne le connaît pas.",
    nothingToAsk: "Rien à renseigner ici. Cela ne dit rien du danger de ta sortie.",
    conditions: "AlpiSafe ne sait pas si tu as lu la météo et le bulletin d’avalanche : consulte-les à la source, le jour du départ et la veille.",
    conditionsButton: "Voir la météo et le bulletin",
    previous: (label: string) => `← ${label}`,
    next: (label: string) => `Suivant : ${label} →`,
  },
  schedule: {
    noElevation: "Pas d’horaire estimé : ce fichier n’a pas d’altitude. La distance seule donnerait une durée trompeuse.",
    caution: "Estimation, pas une promesse : elle ne compte ni la technique, ni la neige, ni l’altitude, ni la fatigue, ni la taille du groupe. Garde de la marge.",
    otherActivity: {
      alpinisme: "Cet horaire suit une règle de randonnée : elle ne vaut pas pour l’alpinisme. Règle les vitesses sur les temps de ta source.",
      ski: "Cet horaire suit une règle de randonnée : elle ne vaut pas pour le ski de randonnée. Règle les vitesses sur ton rythme à la montée et à la descente.",
      escalade: "Cet horaire suit une règle de randonnée : elle ne vaut pas pour l’escalade, les longueurs n’y sont pas comptées.",
      "via-ferrata": "Cet horaire suit une règle de randonnée : elle ne vaut pas pour la via ferrata. Reprends les temps de ta source.",
    } satisfies Record<Exclude<ActivityId, "randonnee">, string>,
    partialElevation: "Altitude incomplète : la durée est probablement sous-estimée.",
    gap: "La coupure de la trace n’est pas comptée : ajoute le temps pour la franchir.",
    straightLines: "Route en lignes droites : la distance et la durée réelles sont probablement plus grandes.",
    severalDays: "Sur plusieurs jours, pas d’heures de passage : AlpiSafe ne sait pas où tu t’arrêtes. Les durées s’additionnent sur toute la trace.",
    method: "Règle de randonnée tirée de la norme DIN 33466, reprise par les clubs alpins : on calcule le temps à plat et le temps vertical (montée et descente additionnées), puis on prend le plus long des deux et la moitié de l’autre. Les pauses s’ajoutent, réparties au prorata de la marche. En ski, en alpinisme ou sur la neige, ajuste les vitesses à ton rythme.",
  },
  rating: {
    pickActivity: "Choisis l’activité dans « Ta sortie » pour voir ses échelles publiées.",
    noScale: "Non précisé ou autre échelle",
    allDegrees: "Tous les degrés",
    read: "Lire l’échelle publiée",
    summarised: "Explications résumées par AlpiSafe : le texte publié fait foi. Une cotation ne dit rien des conditions du jour.",
    unchecked: "AlpiSafe ne vérifie pas les cotations. Les crans bleus disent seulement la place du degré dans son échelle : ni les conditions du jour, ni un danger, et deux échelles ne se comparent pas.",
    badYear: "Une année à quatre chiffres, pas dans le futur.",
    age: "Une source de cinq ans ou plus est signalée ancienne (seuil provisoire).",
  },
  compare: {
    notRated: "Une des deux traces n’a pas de cotation reconnue : la difficulté ne se compare pas.",
    otherScale: "Référentiels différents : ces deux degrés ne se comparent pas.",
    noElevation: (which: "main" | "variant" | "both") =>
      `${{ main: "La trace principale n’a", variant: "La variante n’a", both: "Aucune des deux traces n’a" }[which]} pas d’altitude : montée, descente, pente et durée ne se comparent pas.`,
    slope: "La pente est celle de la trace, d’après ses altitudes : elle ne dit rien du terrain autour ni des passages délicats.",
    uncheckedTitle: "Ce qu’AlpiSafe n’a vérifié pour aucune des deux",
    unchecked: ["Fermetures officielles", "Passages raides ou délicats signalés par un topo", "Abris et refuges, et leur accès", "Météo", "Bulletin d’avalanche et neige", "Points d’eau"],
    noRanking: "AlpiSafe ne classe pas les deux traces : plus courte ou moins raide sur ces données ne veut pas dire moins dangereuse.",
  },
  details: {
    pastDate: "Cette date est passée : vérifie-la.",
    party: "Un prénom suffit. La liste reste dans ce navigateur, avec la sortie si tu l’enregistres. Le groupe ne change pas l’horaire estimé.",
  },
  party: {
    declaration: "C’est ta déclaration : AlpiSafe ne contrôle ni les DVA ni le matériel, et ne juge pas ton équipe.",
    sheetNote: "Déclaré par les participants, non vérifié par AlpiSafe. Un contrôle se fait sur place, DVA allumés, avant de partir.",
    notSet: "Non renseigné",
    declared: "Déclaré",
    notDone: "Non fait",
  },
  sheet: {
    unchecked: "AlpiSafe n’a vérifié ni la météo, ni le bulletin d’avalanche, ni la neige, ni les fermetures, ni les refuges, ni l’eau : fais-le à la source avant de partir.",
    footer: "Cette fiche aide à préparer. Elle ne remplace ni l’expérience, ni un guide, ni les bulletins officiels, ni les décisions sur le terrain, et elle ne suit personne.",
    invalidTiming: "Horaire non calculé : une saisie est hors bornes.",
    variantNotIncluded: "La variante est seulement comparée ici : son tracé n’est pas dans le GPX exporté.",
    names: "Mettre les prénoms dans la fiche",
    where: "Les fichiers sont fabriqués dans ton navigateur : rien n’est envoyé.",
    shareHint: "Le partage ouvre le menu de ton appareil : c’est toi qui choisis à qui.",
    gpxContent: "Le GPX contient la trace affichée, les repères de ton fichier et tes points ajoutés. L’horaire, le plan B et la variante n’y sont pas.",
    shareFailed: "Le partage n’a pas abouti. Télécharge la fiche, puis envoie-la toi-même.",
  },
  checklist: {
    count: (done: number, total: number) => `${done} sur ${total} ${done > 1 ? "cochées" : "cochée"}.`,
    unknown: "Liste écrite à la main : AlpiSafe ne sait pas ce qu’il faut emporter et ne juge pas ta liste.",
    full: "La liste est pleine : retire une ligne pour en ajouter une autre.",
    models: "Un modèle garde tes lignes, sans les cases, dans ce navigateur : ni compte ni envoi. Reprendre un modèle ajoute les lignes qui manquent, sans rien retirer.",
    noModel: "Aucun modèle gardé sur cet appareil.",
    modelsFull: "Plus de place pour un nouveau modèle : supprimes-en un, ou reprends un nom existant pour le remplacer.",
    notKept: "Ce modèle n’a pas pu être gardé sur cet appareil (navigation privée, stockage plein ou refusé). Il ne vaudra que pour cette visite.",
    published: "Listes publiées ailleurs, à lire chez leur éditeur. AlpiSafe n’en recopie rien.",
    noPublished: "Aucune liste publiée relevée pour cette activité.",
  },
  pack: {
    unknown: "Poids saisis par toi : AlpiSafe n’estime aucun poids, ne dit pas si ton sac est trop lourd ou bien réglé, et n’additionne jamais l’estimé au pesé.",
    full: "Le sac est plein : retire une ligne pour en ajouter une autre.",
    badGrams: "Écris des grammes entiers, de 1 à 50 000, ou laisse vide.",
    gear: "Mon matériel garde les objets et leur poids, sans la quantité, dans ce navigateur : ni compte ni envoi. Rien n’y est mis sans ton geste.",
    noGear: "Aucun objet gardé sur cet appareil.",
    gearFull: "Plus de place dans ton matériel : oublie un objet, ou reprends un nom existant pour le remplacer.",
    notKept: "Cet objet n’a pas pu être gardé sur cet appareil (navigation privée, stockage plein ou refusé). Il ne vaudra que pour cette visite.",
  },
  turnaround: {
    late: "L’horaire estimé atteint ou dépasse ta limite à ce point : pars plus tôt, raccourcis, ou prévois de faire demi-tour avant.",
    beforeStart: "Ta limite tombe avant l’heure de départ : vérifie les deux heures.",
  },
  saved: {
    done: "Sortie enregistrée sur cet appareil. Pense à enregistrer de nouveau après tes changements.",
    failed: "Impossible d’enregistrer sur cet appareil (navigation privée, stockage plein ou refusé). Ta sortie reste à l’écran.",
    unreadable: "Les sorties gardées sur cet appareil ne peuvent pas être lues dans ce navigateur.",
    notDeleted: "La sortie n’a pas pu être supprimée. Réessaie, ou efface les données du site dans ton navigateur.",
    unopenable: "Cette sortie enregistrée ne peut plus être ouverte : son fichier est illisible.",
    where: "Rien n’est gardé sans ce bouton. La sortie, trace comprise, reste dans ce navigateur : ni compte ni envoi. Un nettoyage du navigateur peut l’effacer, garde aussi ton fichier GPX.",
  },
  refuges: {
    title: "Refuges et cabanes",
    sent: "Refuges gardés, gîtes d’étape, cabanes et abris de refuges.info, un service collaboratif surtout fourni dans les Alpes françaises. Quand tu lances la recherche, un rectangle autour de la zone part chez refuges.info, jamais ta trace ; ouvrir une fiche lui envoie son numéro.",
    around: "Autour du centre de la carte",
    along: "Le long de ma trace",
    asking: "Demande à refuges.info…",
    failed: "refuges.info n’a pas répondu, ou sa réponse est illisible. Réessaie, ou cherche sur",
    site: "refuges.info",
    list: "Hébergements trouvés",
    found: (count: number, area: HutArea) => {
      const where =
        area.kind === "track"
          ? `à ${area.radiusM / 1000} km ou moins de ta trace`
          : `à ${area.radiusM / 1000} km ou moins du centre ${[area.center.lat, area.center.lng].map((v) => v.toFixed(4).replace(".", ",")).join(", ")}`;
      return count
        ? `${count} ${count > 1 ? "hébergements" : "hébergement"} ${where}, à vol d’oiseau.`
        : `Aucun hébergement renvoyé par refuges.info ${where}. Ça ne prouve pas qu’il n’y en a pas, surtout hors de France.`;
    },
    truncated: "La zone est trop grande : refuges.info a arrêté sa liste, des hébergements peuvent manquer. Cherche autour d’un point plus précis.",
    distance: (value: string, kind: HutArea["kind"]) => `à ${value} ${kind === "track" ? "de la trace" : "du centre"}`,
    noAltitude: "altitude inconnue",
    places: (count: number | null) => (count === null ? "Places : non renseignées" : count === 0 ? "0 place indiquée, à vérifier" : `${count} ${count > 1 ? "places indiquées" : "place indiquée"}`),
    state: (value: string) => `État indiqué : ${value}`,
    noState: "État inconnu : ni ouvert ni fermé",
    access: "Vérifie l’ouverture auprès du refuge. Un refuge ouvert ne rend pas son accès praticable.",
    credit: "Contenu : © Les contributeurs de Refuges.info, licence",
    back: "Revenir à la liste",
    show: "Voir sur la carte",
    sheetAsking: "Demande de la fiche…",
    sheetFailed: "La fiche n’a pas pu être lue. Reviens à la liste et réessaie, ou ouvre-la sur refuges.info.",
    modified: (date: string) => `Fiche modifiée le ${date}. Ce n’est pas la date d’une vérification sur place.`,
    noDate: "Date de modification inconnue.",
    missing: "La période d’ouverture, les tarifs et la réservation n’ont pas de champ dans ces données : cherche-les dans le texte, ou demande au refuge.",
    link: "Voir la fiche sur refuges.info (nouvel onglet)",
  },
  webcams: {
    title: "Webcams",
    sent: "Webcams recensées par Windy, dans l’arc alpin. Quand tu lances la recherche, le centre de la carte, arrondi à environ 1 km, part chez Windy par le serveur d’AlpiSafe. Les images se chargent ensuite directement chez Windy, qui voit ton adresse de connexion.",
    around: "Voir les webcams autour du centre",
    asking: "Demande des webcams…",
    failed: "Webcams indisponibles : Windy ne répond pas, ou sa réponse est illisible.",
    busy: "Trop de demandes de webcams à la fois : patiente une minute, puis relance.",
    outside: "Ce centre de carte est hors de l’arc alpin : déplace la carte, puis relance.",
    list: "Webcams trouvées",
    found: (shown: number, total: number, point: { lat: number; lng: number }, at: string) => {
      const where = `à 15 km autour de ${[point.lat, point.lng].map((v) => v.toFixed(2).replace(".", ",")).join(", ")}, demande du ${at}`;
      if (!shown) return `Aucune webcam active renvoyée par Windy ${where}. Cela ne prouve pas qu’il n’y en a pas.`;
      const some = total > shown ? ` (sur ${total} annoncées)` : "";
      return `${shown} ${shown > 1 ? "webcams" : "webcam"}${some} ${where}.`;
    },
    alt: (title: string) => `Dernière image de la webcam ${title}`,
    distance: (value: string) => `à ${value} du centre`,
    dated: (at: string) => `Image du ${at} (heure de ton appareil)`,
    noDate: "Date de l’image inconnue",
    old: "Image ancienne : elle ne dit rien des conditions actuelles",
    expired: "Image indisponible ou adresse expirée : relance la recherche.",
    limit: "Une webcam montre un seul angle à un instant donné : ce n’est ni une observation du terrain ni un feu vert.",
  },
  search: {
    sources: { ign: "France (IGN)", osm: "Alpes (OpenStreetMap)" } satisfies Record<SearchSource, string>,
    /** Ce qui est couvert et ce qui part, dit avant l'envoi. */
    sent: {
      ign: "Départements alpins français seulement. Quand tu lances la recherche, le texte tapé est envoyé à l’IGN. Rien ne part pendant que tu tapes.",
      osm: "Tout l’arc alpin, avec les données OpenStreetMap, plus ou moins complètes selon les secteurs. Quand tu lances la recherche, le texte tapé est envoyé à Photon, un service public de komoot. Rien ne part pendant que tu tapes.",
    } satisfies Record<SearchSource, string>,
    credit: {
      ign: "Résultats : © IGN, Géoplateforme.",
      osm: "Résultats : © contributeurs OpenStreetMap (ODbL), recherche Photon par komoot.",
    } satisfies Record<SearchSource, string>,
    searching: "Recherche en cours…",
    found: (count: number) => `${count} ${count > 1 ? "lieux trouvés" : "lieu trouvé"}. Vérifie la commune avant de te fier au résultat.`,
    nothing: {
      ign: (query: string) => `Rien trouvé pour « ${query} » en France. Essaie « Alpes (OpenStreetMap) » ou un nom plus court.`,
      osm: (query: string) => `Rien trouvé pour « ${query} » dans OpenStreetMap. Essaie un autre nom, par exemple dans la langue du pays.`,
    } satisfies Record<SearchSource, (query: string) => string>,
    refused: {
      "too-short": "Tape au moins trois caractères.",
      "too-long": "Raccourcis ta recherche : 200 caractères au plus.",
      "bad-start": "Commence par une lettre ou un chiffre.",
    } satisfies Record<QueryProblem, string>,
    busy: "Le service reçoit trop de demandes : patiente quelques secondes, puis relance la recherche.",
    failed: "La recherche n’a pas répondu. Vérifie ta connexion et relance-la. La carte et les massifs restent disponibles.",
    marked: (name: string) => `Repère posé : ${name}. Un lieu trouvé n’est ni un itinéraire ni un accès vérifié.`,
  },
  draw: {
    straight: "Tes points sont reliés en ligne droite : ce n’est pas un chemin. Vérifie sur la carte et dans ta source ce qu’il y a entre eux.",
    how: "Touche la carte pour poser un point. Au clavier : déplace la carte avec les flèches, puis ajoute son centre, marqué par la croix.",
    full: (max: number) => `${max} points au plus : termine ce tracé.`,
    replaces: "En terminant, ce tracé remplacera la trace affichée et ce que tu n’as pas enregistré de sa préparation.",
    done: "Ton tracé est sur la carte, en lignes droites entre tes points : ce n’est pas un chemin vérifié. Sans altitude, pas de profil ni d’horaire.",
  },
  gpxErrors: {
    "too-large": "Ce fichier dépasse 10 Mo. Exporte une trace allégée, puis réessaie.",
    "unsafe-xml": "Ce fichier contient une déclaration DTD, refusée par sécurité. Réexporte-le depuis ton application.",
    "not-xml": "Ce fichier n'est pas un GPX lisible. Vérifie qu'il s'agit bien d'un export .gpx complet.",
    "not-gpx": "Ce fichier XML n'est pas un GPX.",
    "no-track": "Aucune trace ni route d'au moins deux points dans ce fichier.",
    "too-many-points": "Cette trace dépasse 200 000 points. Simplifie-la, puis réessaie.",
  } satisfies Record<GpxErrorCode, string>,
  gpxUnreadable: "Impossible de lire ce fichier. Réessaie avec un export .gpx.",
  gpxWarnings: {
    "invalid-points-skipped": "Des points aux coordonnées invalides ont été écartés.",
    "route-straight-lines": "Route GPX : les points sont reliés en ligne droite (pointillés). Ce n'est pas un chemin vérifié.",
    "sparse-points": "Points très espacés : les segments droits ne suivent pas forcément le terrain.",
    "no-elevation": "Pas d'altitude dans ce fichier : ni profil ni dénivelé.",
    "partial-elevation": "Altitude manquante sur une partie des points : le dénivelé est incomplet.",
  } satisfies Record<GpxWarningCode, string>,
} as const;
