/** Neige au sol : modèle, mesures de stations du SLF et relevés de postes. */
const DRIFT = [
  "aucun", "vu depuis le relevé précédent, plus au moment du relevé", "modéré, vent d’est", "modéré, vent du sud", "modéré, vent d’ouest",
  "modéré, vent du nord", "fort, vent d’est", "fort, vent du sud", "fort, vent d’ouest", "fort, vent du nord",
];
/** Libellés du descriptif de Météo-France (22/04/2026) ; le code 0 a sa propre phrase. */
const AVALANCHE_KIND = [
  "", "aucune avalanche, mais des fissures dans le manteau", "coulées, sèches ou humides", "neige récente sèche, départ ponctuel",
  "neige récente humide, départ ponctuel", "plaque friable", "plaque dure de surface", "surface de vieille neige humide ou mouillée",
  "plaque de fond de neige sèche", "fond de vieille neige humide ou mouillée",
];
const AVALANCHE_ALTITUDE = [
  "", "sous 1 500 m", "entre 1 500 et 1 750 m", "entre 1 750 et 2 000 m", "à plusieurs altitudes, surtout sous 2 000 m",
  "entre 2 000 et 2 250 m", "entre 2 250 et 2 500 m", "entre 2 500 et 3 000 m", "au-dessus de 3 000 m", "à plusieurs altitudes, surtout au-dessus de 2 000 m",
];
const AVALANCHE_ASPECT = [
  "", "versant nord-est", "versant est", "versant sud-est", "versant sud", "versant sud-ouest", "versant ouest", "versant nord-ouest",
  "versant nord", "sans orientation privilégiée",
];

type AlpineNetwork = "geosphere" | "bolzano" | "piemonte" | "trentino";
/** `wind` absent : le réseau ne donne ni vent ni rafale. */
type AlpineText = { snow: string; wind?: string; credit: { before: string; name: string; href: string; licence: string; licenceHref: string; end: string } };

export const snowTexts = {
  summary: "Neige au sol et mesures de stations",
  hour: "Heure",
  missing: "n. f.",
  absent: "non fourni",
  absentFeminine: "non fournie",
  intro: "Deux sources séparées : un calcul de modèle et des mesures sur le terrain. Elles ne sont ni moyennées ni comparées, et chaque valeur dit ce qu’elle est.",
  /** Bloc de la page Météo : la neige d'un lieu, sans étages d'altitude. */
  page: {
    intro: {
      before: "Deux sources séparées : des mesures sur le terrain et un calcul de modèle. AlpiSafe ne les moyenne pas et ne les compare pas. La hauteur de neige ne permet pas de juger le danger d’avalanche : peu de neige n’écarte pas l’avalanche. Lis le ",
      link: "bulletin d’avalanche officiel",
      after: ", quand il y en a un.",
    },
    latest: "Dernières mesures des stations et postes les plus proches du lieu, pas celles du jour choisi plus haut. Regarde d’abord leur altitude, leur distance et l’heure de la mesure.",
    aroundPlace: "Stations cherchées autour du lieu choisi.",
    aroundMassif: "Les stations sont cherchées autour du centre du massif : une autre vallée peut avoir bien plus ou bien moins de neige.",
    send: (coordinates: string, elevation: string) => `Quand tu demandes, les coordonnées arrondies du lieu (${coordinates}) et son altitude (${elevation} m) repartent chez Open-Meteo (Suisse), avec l’adresse de connexion comme toute requête web.`,
    button: "Voir la neige du modèle",
    cell: "Valeur d’une maille du modèle (2 à 13 km), choisie par le service près du lieu d’après son altitude : ce n’est ni la neige du lieu lui-même, ni celle d’une pente. 0 cm dans le modèle ne veut pas dire qu’il n’y a pas de neige sur place.",
    jumps: "Le modèle change avec l’échéance : un saut d’un jour à l’autre n’est pas forcément de la neige tombée ou fondue.",
    caption: (day: string) => `Neige au sol du modèle, ${day}`,
    column: "Neige au sol",
    asked: (elevation: string, km: string, cell: string) => `Altitude demandée : ${elevation} m, celle du lieu. Centre de la maille à ${km} km du lieu (${cell}).`,
    empty: "Le modèle ne donne pas de hauteur de neige pour ce jour.",
    noElevation: "Le service n’a pas donné l’altitude du lieu : la neige du modèle n’est pas demandée.",
    asking: "Demande en cours…",
    busy: "Trop de demandes pour le service météo gratuit. Attends un moment avant de recommencer.",
    failed: "Le modèle de neige ne répond pas, ou sa réponse est illisible : aucune valeur à afficher.",
    stale: "Ce calcul a été demandé il y a plus de trois heures : redemande-le avant de t’y fier.",
    source: { before: "Source : ", name: "Open-Meteo", model: ", modèle ICON du Deutscher Wetterdienst (DWD), ", licence: "CC BY 4.0", end: ". Valeurs converties en cm et arrondies par AlpiSafe." },
  },
  model: {
    title: "Modèle",
    method: "Hauteur de neige au sol calculée par les modèles ICON du service météo allemand (Deutscher Wetterdienst), lue par Open-Meteo, sur une maille de 2 à 13 km selon l’horizon. Le vent, le versant et le relief fin ne sont pas vus : ce n’est pas la neige d’une pente. Le service ne dit pas si l’altitude demandée corrige cette valeur.",
    caption: (day: string) => `Neige au sol du modèle aux trois étages, ${day}`,
    empty: "Le modèle ne donne pas de hauteur de neige pour cette heure.",
    calculated: (moment: string) => `Calcul du modèle, demandé le ${moment}.`,
  },
  measure: {
    title: "Mesure",
    send: "Quand tu demandes, ton navigateur lit sur le serveur d’AlpiSafe les stations et relevés du SLF (Suisse et Liechtenstein) et les derniers relevés des postes de Météo-France, puis choisit lui-même les plus proches du point. Le SLF ne reçoit aucune coordonnée, Météo-France non plus.",
    swissSend: "Ton navigateur lit aussi, sur data.geo.admin.ch, le fichier des deux stations de MétéoSuisse les plus proches : ce serveur voit leurs codes et ton adresse IP, pas ton point.",
    networks: { tyrol: "Tyrol", geosphere: "GeoSphere Austria", bolzano: "Haut-Adige", piemonte: "Piémont" },
    otherSend: (lists: string[], trentino: boolean) => {
      const codes = "les codes de trois stations proches au plus, qu’il demande à Meteotrentino";
      if (!lists.length) return `Ton navigateur lit aussi, sur le serveur d’AlpiSafe, des stations du Trentin : il n’envoie que ${codes}. Aucune coordonnée ne part.`;
      const [what, asked] = lists.length === 1 ? ["la liste des stations", "quelle liste est demandée"] : ["des listes de stations", "quelles listes sont demandées"];
      return `Ton navigateur lit aussi, sur le serveur d’AlpiSafe, ${what} (${lists.join(", ")}) et choisit les plus proches : aucune coordonnée ne part, le serveur voit seulement ${asked}.${trentino ? ` Pour le Trentin, il lui envoie ${codes}.` : ""}`;
    },
    button: "Voir les mesures de stations proches",
    history: {
      sentence: (station: string, altitude: string, values: string) => `Hauteur de neige au sol mesurée à ${station} (${altitude} m) : ${values}.`,
      value: (depth: string, date: string) => `${depth} cm le ${date}`,
      curve: (station: string, low: string, high: string, from: string, to: string) => `Courbe de la hauteur de neige à ${station}, entre ${low} et ${high} cm, du ${from} au ${to}.`,
      change: "Une hausse n’est pas la quantité de neige tombée. Une baisse peut venir du tassement, de la fonte ou du vent : la mesure ne dit pas lequel.",
      point: "Une station mesure un seul point : la hauteur peut être très différente à côté.",
      unchecked: "Données brutes, pas toutes contrôlées.",
    },
    asking: "Demande en cours…",
    failed: "Les mesures des stations ne répondent pas : aucune valeur à afficher.",
    sourceFailed: {
      stations: "Les stations automatiques du SLF ne répondent pas.",
      plots: "Les relevés à la main du SLF ne répondent pas.",
      france: "Les postes de Météo-France ne répondent pas.",
      meteoswiss: "Un fichier de station de MétéoSuisse au moins n’a pas pu être lu.",
      tyrol: "Les stations du Tyrol ne répondent pas.",
      geosphere: "Les stations de GeoSphere Austria ne répondent pas.",
      bolzano: "Les stations du Haut-Adige ne répondent pas.",
      piemonte: "Les relevés de neige du Piémont ne répondent pas.",
      trentino: "Une station du Trentin au moins ne répond pas.",
    },
    none: "Aucune station de mesure, ni poste de Météo-France avec un relevé récent à moins de 40 km du point : rien n’est affiché à la place.",
    reference: "Stations cherchées autour du point de l’étage du milieu.",
    groups: {
      stations: "Stations de neige automatiques (SLF)",
      wind: "Stations de vent (SLF)",
      swiss: "Stations automatiques (MétéoSuisse)",
      plots: "Relevés à la main (SLF)",
      french: "Postes nivo-météo (Météo-France)",
      tyrol: "Stations de neige (Lawinenwarndienst Tirol)",
      tyrolWind: "Stations de vent (Lawinenwarndienst Tirol)",
    },
    alpine: {
      geosphere: {
        snow: "Stations de neige (GeoSphere Austria)",
        wind: "Stations de vent (GeoSphere Austria)",
        credit: {
          before: "Mesures d’Autriche : ", name: "GeoSphere Austria", href: "https://doi.org/10.60669/5ebv-gm29",
          licence: "CC BY 4.0", licenceHref: "https://creativecommons.org/licenses/by/4.0/",
          end: ". Stations TAWES, données brutes ; vent converti de m/s en km/h et valeurs arrondies par AlpiSafe.",
        },
      },
      bolzano: {
        snow: "Stations de neige (Province de Bolzano, Haut-Adige)",
        wind: "Stations de vent (Province de Bolzano, Haut-Adige)",
        credit: {
          before: "Mesures du Haut-Adige : ", name: "Provincia autonoma di Bolzano, Open Data", href: "https://data.civis.bz.it/it/dataset/misure-meteo-e-idrografiche",
          licence: "CC0", licenceHref: "https://creativecommons.org/publicdomain/zero/1.0/",
          end: ". Mesures automatiques ; vent converti de m/s en km/h et valeurs arrondies par AlpiSafe.",
        },
      },
      piemonte: {
        snow: "Relevés de neige quotidiens (Arpa Piemonte)",
        credit: {
          before: "Fonte: ", name: "Arpa Piemonte - www.arpa.piemonte.it", href: "https://www.arpa.piemonte.it",
          licence: "CC BY 4.0", licenceHref: "https://creativecommons.org/licenses/by/4.0/",
          end: ". Hauteur de neige validée, relevée une fois par jour et arrondie par AlpiSafe ; ce n’est pas une mesure de l’heure. Air et vent non repris.",
        },
      },
      trentino: {
        snow: "Stations de neige (Meteotrentino, Trentin)",
        wind: "Stations de vent (Meteotrentino, Trentin)",
        credit: {
          before: "Mesures du Trentin : ", name: "Meteotrentino, Provincia autonoma di Trento", href: "https://dati.trentino.it/dataset/meteo-data",
          licence: "CC BY 4.0", licenceHref: "https://creativecommons.org/licenses/by/4.0/",
          end: ". Mesures automatiques ; vent converti de m/s en km/h et valeurs arrondies par AlpiSafe.",
        },
      },
    } as Record<AlpineNetwork, AlpineText>,
    place: (km: string, elevation: string, kind: "station" | "poste" = "station") => `à ${km} km du point, ${kind} à ${elevation} m`,
    reading: (depth: string, moment: string, age: string) => `${depth} cm, mesurés le ${moment} (${age})`,
    stationWeather: (air: string, wind: string, gust: string, moment: string, age: string, minutes = 30) =>
      `Air ${air} · vent moyen ${wind} · rafale ${gust} (sur ${minutes} min), le ${moment} (${age})`,
    swissDepth: (depth: string) => `Hauteur de neige ${depth}`,
    swissMore: "Humidité, précipitations, soleil",
    swissDetails: (humidity: string, rain: string, sun: string) => `Humidité de l’air ${humidity} · précipitations sur 10 min ${rain} · soleil sur 10 min ${sun}`,
    swissNoValue: "Aucune mesure dans le fichier du jour de cette station.",
    stationPlace: (name: string, elevation: string, km: string) => `Mesuré à ${name} (${elevation} m, à ${km} km du point)`,
    tyrolSnow: (depth: string, change: string) => `Hauteur de neige ${depth} · variation de la hauteur sur 24 h ${change}`,
    airWind: (air: string, wind: string, gust: string) => `Air ${air} · vent moyen ${wind} · rafale ${gust}`,
    tyrolNoWeather: "Air et vent : non fournis par cette station.",
    tyrolOld: (hours: number) => `Mesure au-delà de ${hours} h : le service annonce une mise à jour au moins toutes les heures.`,
    dailyReading: (moment: string, age: string) => `Relevé quotidien du ${moment}, heure italienne (${age}).`,
    atClock: (clock: string) => `à ${clock}`,
    directionAt: (clock: string) => `direction à ${clock}`,
    noDepth: "Hauteur de neige : non fournie",
    yesterday: "Relevé d’hier.",
    dayBefore: "Relevé d’avant-hier.",
    alpineOld: (hours: number) => `Mesure au-delà de ${hours} h : la station n’a rien transmis de plus récent.`,
    noWeather: "Air et vent : non fournis depuis 48 h.",
    plot: (depth: string, fresh: string) => `Hauteur de neige ${depth} · neige fraîche sur 24 h ${fresh}`,
    postSnow: (depth: string, fresh: string) => `Hauteur de neige ${depth} · neige fraîche ${fresh}`,
    postWeather: (air: string, wind: string, surface: string) => `Air ${air} · vent ${wind} · surface de la neige ${surface}`,
    drift: (code: number | null) => `Chasse-neige en altitude vu par le poste : ${code === null ? "non fourni" : DRIFT[code]}`,
    avalanche: (kind: number, altitude: number | null, aspect: number | null) =>
      kind === 0
        ? "Le poste note : ni avalanche, ni coulée, ni fissure."
        : `Le poste note : ${[AVALANCHE_KIND[kind], altitude ? `départ ${AVALANCHE_ALTITUDE[altitude]}` : "", aspect ? AVALANCHE_ASPECT[aspect] : ""].filter(Boolean).join(", ")}.`,
    noAvalanche: "Avalanches observées : non fournies dans ces relevés.",
    avalancheCaveat: "Une absence d’avalanche observée ne dit rien du danger.",
    measuredAt: (moment: string, age: string) => `Relevé le ${moment} (${age}).`,
    from: (speed: string, direction: string | null) => (direction ? `${speed} de ${direction}` : speed),
    frenchLimits: "Les relevés français paraissent avec environ un jour de retard. La neige fraîche est celle notée par le poste ; la durée du cumul n’est pas indiquée en clair dans le fichier. Certains massifs n’ont pas de poste avec un relevé récent.",
    farPost: (km: number) => `Poste au-delà de ${km} km du point : son relevé ne dit pas la neige de ton itinéraire.`,
    notes: {
      far: (km: number) => `Station au-delà de ${km} km du point : sa mesure ne dit pas la neige de ton itinéraire.`,
      farWind: (km: number) => `Station au-delà de ${km} km du point : sa mesure ne dit pas le vent de ton itinéraire.`,
      old: (hours: number, minutes = 30) => `Mesure au-delà de ${hours} h : la station mesure toutes les ${minutes} minutes.`,
      farWeather: (km: number) => `Station au-delà de ${km} km du point : sa mesure ne dit pas le temps de ton itinéraire.`,
      expired: (hours: number) => `Mesure de plus de ${hours} h : sa valeur n’est pas affichée.`,
      "no-value": "Aucune hauteur lue sur cette station.",
    },
    thresholds: (far: number, old: number, max: number, covered: { abroad: boolean; piemonte: boolean }) =>
      `Ces seuils d’affichage sont fixés par AlpiSafe, pas par les services ni par la science : station signalée loin au-delà de ${far} km, mesure automatique signalée ancienne au-delà de ${old} h, aucune station cherchée au-delà de ${max} km, relevé à la main écarté après 48 h et relevé français après 72 h.${covered.piemonte ? " Relevé quotidien du Piémont : signalé dès qu’il date d’avant aujourd’hui." : ""}${covered.abroad ? " Stations d’Autriche et d’Italie : une valeur plus vieille d’une heure que leur dernière mesure n’est pas reprise." : ""}`,
    limits: "Une station mesure à un seul endroit : elle ne dit rien d’une crête voisine, d’un autre versant ou d’une autre altitude, ni de l’état de la neige ou du danger d’avalanche. AlpiSafe ne juge ni de la skiabilité ni de l’état de la neige.",
    source: "Mesures suisses : ",
    sourceName: "WSL-Institut pour l’étude de la neige et des avalanches SLF",
    licenceWord: ", licence ",
    sourceEnd: ". Données brutes, pas toujours corrigées ni contrôlées.",
    tyrolSource: "Mesures du Tyrol : ",
    tyrolSourceName: "Land Tirol, Lawinenwarndienst",
    tyrolSourceEnd: ". Mesures automatiques, arrondies par AlpiSafe ; seules les stations du Lawinenwarndienst sont reprises.",
    swissSource: "Source: MeteoSwiss",
    swissSourceEnd: ". Mesures automatiques, arrondies par AlpiSafe. Air et humidité à 2 m du sol ; les fichiers ne donnent pas la hauteur du capteur de vent.",
    franceSource: "Relevés français : ",
    franceSourceName: "Météo-France, réseau nivo-météorologique",
    franceSourceEnd: ". Valeurs converties (cm, °C, km/h) et arrondies par AlpiSafe.",
    asked: (moment: string) => `Demandé le ${moment}.`,
    ago: { minutes: (n: number) => `il y a ${n} min`, hours: (n: number) => `il y a ${n} h` },
  },
};
