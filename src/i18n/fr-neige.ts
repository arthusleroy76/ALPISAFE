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

export const snowTexts = {
  summary: "Neige au sol et mesures de stations",
  hour: "Heure",
  missing: "n. f.",
  absent: "non fourni",
  intro: "Deux sources séparées : un calcul de modèle et des mesures sur le terrain. Elles ne sont ni moyennées ni comparées, et chaque valeur dit ce qu’elle est.",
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
    button: "Voir les mesures de stations proches",
    asking: "Demande en cours…",
    failed: "Les mesures des stations ne répondent pas : aucune valeur à afficher.",
    sourceFailed: {
      stations: "Les stations automatiques du SLF ne répondent pas.",
      plots: "Les relevés à la main du SLF ne répondent pas.",
      france: "Les postes de Météo-France ne répondent pas.",
    },
    none: "Aucune station du SLF ni poste de Météo-France avec un relevé récent à moins de 40 km du point : rien n’est affiché à la place.",
    reference: "Stations cherchées autour du point de l’étage du milieu.",
    groups: {
      stations: "Stations de neige automatiques (SLF)",
      wind: "Stations de vent (SLF)",
      plots: "Relevés à la main (SLF)",
      french: "Postes nivo-météo (Météo-France)",
    },
    place: (km: string, elevation: string, kind: "station" | "poste" = "station") => `à ${km} km du point, ${kind} à ${elevation} m`,
    reading: (depth: string, moment: string, age: string) => `${depth} cm, mesurés le ${moment} (${age})`,
    stationWeather: (air: string, wind: string, gust: string, moment: string, age: string) =>
      `Air ${air} · vent moyen ${wind} · rafale ${gust} (sur 30 min), le ${moment} (${age})`,
    noWeather: "Air et vent : non fourni depuis 48 h.",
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
      old: (hours: number) => `Mesure au-delà de ${hours} h : la station mesure toutes les 30 minutes.`,
      expired: (hours: number) => `Mesure de plus de ${hours} h : sa valeur n’est pas affichée.`,
      "no-value": "Aucune hauteur lue sur cette station.",
    },
    thresholds: (far: number, old: number, max: number) =>
      `Ces seuils d’affichage sont fixés par AlpiSafe, pas par les services ni par la science : station signalée loin au-delà de ${far} km, mesure automatique signalée ancienne au-delà de ${old} h, aucune station cherchée au-delà de ${max} km, relevé à la main écarté après 48 h et relevé français après 72 h.`,
    limits: "Une station mesure à un seul endroit : elle ne dit ni l’état de la neige, ni le danger d’avalanche, ni la neige ou le vent d’un autre versant ou d’une autre altitude. AlpiSafe ne juge ni de la skiabilité ni de l’état de la neige.",
    source: "Mesures suisses : ",
    sourceName: "WSL-Institut pour l’étude de la neige et des avalanches SLF",
    licenceWord: ", licence ",
    sourceEnd: ". Données brutes, pas toujours corrigées ni contrôlées.",
    franceSource: "Relevés français : ",
    franceSourceName: "Météo-France, réseau nivo-météorologique",
    franceSourceEnd: ". Valeurs converties (cm, °C, km/h) et arrondies par AlpiSafe.",
    asked: (moment: string) => `Demandé le ${moment}.`,
    ago: { minutes: (n: number) => `il y a ${n} min`, hours: (n: number) => `il y a ${n} h` },
  },
};
