/**
 * Les textes de la synthèse de la sortie, à part de `fr.ts` : ils ne servent qu'à l'onglet Préparer et à la fiche,
 * et ne doivent pas alourdir le JavaScript des pages de texte.
 */
export const synthesisTexts = {
  title: "Synthèse de la sortie",
  intro: "Ce qu’AlpiSafe sait déjà de ta sortie, au même endroit, chaque ligne avec sa source et sa date. Rien ici ne dit si la sortie est raisonnable : à toi de croiser et de décider.",
  summary: (notLoaded: number, askedAt: number | null) => {
    const parts: string[] = [];
    if (notLoaded > 0) parts.push(`${notLoaded} rubrique${notLoaded > 1 ? "s" : ""} non chargée${notLoaded > 1 ? "s" : ""}`);
    if (askedAt !== null) {
      const day = new Intl.DateTimeFormat("fr-FR", { day: "2-digit", month: "2-digit" }).format(askedAt);
      const hour = new Intl.DateTimeFormat("fr-FR", { hour: "2-digit", minute: "2-digit" }).format(askedAt);
      parts.push(`dernière demande le ${day} à ${hour}`);
    }
    return parts.length ? parts.join(" · ") : "toutes les rubriques ont une réponse";
  },
  gather: "Rassembler les infos",
  gathering: "Demande des infos…",
  gatherSent: "Le bouton lance les demandes que tu ferais une à une, par le serveur d’AlpiSafe : le départ de ta trace, arrondi, part chez Open-Meteo (météo, il remplace le point choisi dans Conditions) et chez Windy (webcams) ; les bulletins de Météo-France (massif choisi), du SLF et de l’Euregio sont lus pour toute leur zone, sans coordonnée. Les tuiles du relief, demandées à Mapterhorn pour calculer les orientations, laissent deviner la zone approximative de ta trace, pas la trace elle-même. Rien ne part avant ton clic.",
  noStart: "Cette trace n’a pas de point de départ lisible : AlpiSafe ne peut rien rassembler.",
  notLoaded: "Pas encore chargé : lance « Rassembler les infos ».",
  state: { known: "Chargé", "not-loaded": "Non chargé", none: "Rien trouvé", expired: "Périmé", link: "Lien seulement" },
  massif: "Massif pour le bulletin français",
  massifNone: "Choisir un massif",
  weather: {
    title: "Météo aux heures de passage",
    source: "Open-Meteo (CC BY 4.0), modèles ICON",
    point: (where: string, at: string) => `Prévision du point ${where}, demandée le ${at}.`,
    runs: (list: string) => `Derniers calculs des modèles : ${list}.`,
    noRun: "Heure de calcul des modèles : inconnue.",
    passage: (shown: number, total: number) => `${shown} point${shown > 1 ? "s" : ""} de passage sur ${total} ${shown > 1 ? "ont" : "a"} une prévision à l’heure estimée.`,
    "no-date": "Pas d’heure de passage : ajoute la date de la sortie.",
    "no-start": "Pas d’heure de passage : ajoute l’heure de départ.",
    "several-days": "Pas d’heure de passage sur plusieurs jours : AlpiSafe ignore où tu t’arrêtes.",
    stale: "Cette prévision date de plus de trois heures : redemande-la avant de t’y fier.",
    none: "Aucune prévision reçue.",
  },
  avalanche: {
    title: "Bulletin d’avalanche",
    line: (source: string, area: string | null) => `${source}${area ? ` : ${area}` : ""}.`,
    published: (at: string) => `Diffusé le ${at}.`,
    noPublished: "Date de diffusion non donnée par le bulletin.",
    valid: (from: string | null, to: string) => (from ? `Valable du ${from} au ${to}.` : `Valable jusqu’au ${to}.`),
    expired: (to: string) => `Bulletin périmé : sa validité a pris fin le ${to}. Ne l’utilise pas.`,
    upcoming: "Bulletin à venir : pas encore en vigueur.",
    cited: (what: string, list: string[]) => `${what} citées par le bulletin : ${list.length ? list.join(", ") : "non précisés"}.`,
    elevations: "Altitudes",
    aspects: "Orientations",
    none: (source: string) => `${source} : aucun bulletin pour ce point. Rien n’est comblé à la place.`,
    unreachable: (source: string) => `${source} : le bulletin n’a pas pu être lu pour l’instant. Rien n’est comblé à la place.`,
    noFrance: "Bulletin français : choisis un massif pour le lire.",
    track: (min: number, max: number) => `Ta trace va de ${min} à ${max} m (altitudes du fichier).`,
    trackNoElevation: "Altitudes de ta trace : inconnues, le fichier n’en a pas.",
    trackAspects: (list: string[], at: string, slope: number) => `Versants à ${slope}° ou plus sous ta trace, d’après le modèle de relief (${at}) : ${list.join(", ")}.`,
    trackAspectsNone: (at: string, slope: number) => `Non repéré par ce calcul (un point tous les 100 m, sous la trace seulement, versants à ${slope}° ou plus, ${at}) : un couloir court ou une pente au-dessus de la trace peut échapper au calcul.`,
    aboveTrack: "Les pentes au-dessus de ta trace, d’où peuvent partir des avalanches, ne sont pas lues.",
    startOnly: "Bulletin du point de départ seulement ; une trace qui change de zone peut relever d’un autre bulletin.",
    trackAspectsUnknown: "Orientations sous ta trace : pas encore calculées.",
    trackAspectsFailed: "Orientations sous ta trace : le relief n’a pas pu être lu, ou la trace est trop étendue.",
    cross: "À croiser toi-même : le bulletin vaut pour une région entière, le modèle de relief ne voit ni les replats ni les couloirs fins. Ni l’un ni l’autre ne dit si ton itinéraire est raisonnable.",
    source: "Météo-France (Licence Ouverte 2.0), SLF (CC BY 4.0), Euregio (CC BY 4.0)",
  },
  huts: {
    title: "Refuges de la sortie",
    none: "Aucun refuge ajouté à la sortie. Tu les ajoutes depuis « Lieux et couches », dans les outils de la carte.",
    count: (n: number) => `${n} refuge${n > 1 ? "s" : ""} noté${n > 1 ? "s" : ""} dans la sortie.`,
    one: (name: string, day: string, state: string | null) => `${name} : copié le ${day}, état écrit par les contributeurs : ${state ?? "inconnu"}.`,
    source: "refuges.info (CC BY-SA 2.0)",
    check: "Ouverture, gardiennage et places : à demander au refuge.",
  },
  webcams: {
    title: "Webcams proches",
    source: "Windy",
    found: (n: number, total: number, at: string) => `${n} webcam${n > 1 ? "s" : ""}${total > n ? ` (sur ${total} annoncées)` : ""} à 15 km du départ, demande du ${at}.`,
    zero: (at: string) => `Aucune webcam active à 15 km du départ, demande du ${at}. Cela ne prouve pas qu’il n’y en a pas.`,
    last: (at: string) => `Image la plus récente : ${at} (heure de ton appareil).`,
    lastUnknown: "Date des images : inconnue.",
    failed: "Webcams indisponibles pour l’instant : Windy ne répond pas.",
    outside: "Le départ est hors des Alpes et des Pyrénées, que couvre la recherche de webcams.",
    busy: "Trop de demandes de webcams à la fois : patiente une minute, puis relance.",
  },
  stories: {
    title: "Récits et retours récents",
    source: "camptocamp.org (liens seulement)",
    linkC2c: (name: string) => `Sorties et commentaires de « ${name} » sur camptocamp (nouvel onglet)`,
    linkSearch: "Chercher des retours récents sur camptocamp (nouvel onglet)",
    note: "AlpiSafe ne recopie aucun récit et n’en donne pas la date : lis la date sur chaque récit, et méfie-toi d’un retour ancien.",
    noteSearch: "Cet itinéraire ne vient pas de camptocamp : la recherche est générique, vérifie qu’il s’agit bien de ton itinéraire.",
  },
  unknownTitle: "Ce qu’AlpiSafe ne sait pas",
  unknown: [
    "L’état réel de l’itinéraire : neige, glace, passages, cheminement. Il vient des récits récents et des gardiens, pas d’un service officiel.",
    "La hauteur de neige mesurée sur place : pas encore branchée dans AlpiSafe.",
    "La disponibilité des refuges : ouverture, gardiennage, places.",
    "L’accès et les routes : fermetures, parkings, navettes.",
  ],
  verifyTitle: "À vérifier par toi",
  verifyNone: "Rien de manquant dans ta préparation. Cela ne dit rien du danger de ta sortie.",
  sheetNote: "Synthèse faite à partir de ce qui était chargé à l’écran à ce moment : redemande les infos le jour du départ.",
  sheetNotLoaded: "Non chargé au moment de la fiche.",
  sheetSource: "Source",
} as const;
