/** Textes de La Suisse à pied et des fermetures, à part de `fr.ts` : « Préparer » ne les charge pas. */
export const frClosures = {
  /** Préparer, quand il n'y a pas de trace à suivre. */
  prep: {
    none: "Les signalements de chemins se cherchent le long d’une trace. Sans trace, rien n’est cherché : ça ne veut pas dire que les chemins sont ouverts.",
    unreadable: "La trace est illisible : les signalements ne sont pas cherchés. Ça ne veut pas dire que les chemins sont ouverts.",
  },
  lead: "Signalements des chemins de randonnée de Suisse et du Liechtenstein : rien ici pour le VTT, le ski, la raquette, les via ferrata ou les routes d’accès. Au clic, le rectangle qui entoure le tracé part chez geo.admin.ch.",
  ask: "Chercher les signalements",
  asking: "Demande des signalements…",
  failed: "geo.admin.ch n’a pas répondu, ou sa réponse est illisible : les signalements n’ont pas été lus.",
  busy: "geo.admin.ch reçoit trop de demandes : les signalements n’ont pas été lus. Réessaie dans un moment.",
  outside: "Ce tracé est hors de la zone couverte : rien n’a été demandé.",
  near: (count: number, meters: number) => `${count} ${count > 1 ? "signalements" : "signalement"} à moins de ${meters} m de la ligne de ce tracé.`,
  none: (meters: number) =>
    `Aucun signalement reçu à moins de ${meters} m de la ligne de ce tracé. Ça ne dit rien de l’état du chemin : on trouve surtout ici les fermetures de plus d’une semaine transmises à Suisse Rando. Neige, glace, éboulement récent ou passerelle retirée peuvent manquer.`,
  noneCut: (meters: number) => `Aucun des signalements reçus n’est à moins de ${meters} m de la ligne de ce tracé. Ça ne dit rien de l’état du chemin.`,
  elsewhere: "D’autres sont listés plus bas : ton chemin réel peut s’écarter du tracé.",
  uncovered: "La partie du tracé hors de Suisse et du Liechtenstein n’est pas couverte.",
  partial: "Seule la partie chargée de ce tracé a été comparée.",
  detourOnly: (meters: number) => `Seule la déviation passe à moins de ${meters} m de ce tracé : le tronçon fermé est plus loin.`,
  state: (state: string) => `État indiqué par la source : ${state}.`,
  ended: "Période indiquée terminée à la date de lecture.",
  upcoming: "Période indiquée pas encore commencée à la date de lecture.",
  farther: (count: number, meters: number) => `${count} ${count > 1 ? "autres signalements" : "autre signalement"} dans le rectangle du tracé, à plus de ${meters} m`,
  cut: "La liste reçue est coupée : d’autres signalements peuvent manquer.",
  from: (provider: string) => `Transmis par : ${provider}.`,
  official: "Voir sur map.geo.admin.ch (nouvel onglet)",
  more: "Page citée par la source (nouvel onglet)",
  german: "Texte allemand d’origine",
  source: (day: string) =>
    `Source : OFROU, cantons, SuisseMobile et Suisse Rando (Opendata BY), lue le ${day}. L’éditeur ne garantit ni l’exactitude, ni l’exhaustivité, ni l’actualité de ces données. Sur place, la signalisation et les barrières passent avant cette liste.`,
  disclaimer: "Remarque de Suisse Rando sur l’exhaustivité (nouvel onglet)",
};

export const frTraces = {
  multiPitchOnly: "Escalade : seules les voies que camptocamp classe « plusieurs longueurs » sont gardées. Les falaises d’une longueur n’apparaissent pas ici.",
  /** Remplace `fr.routes.lead` quand La Suisse à pied est branchée : tout ne vient pas de contributeurs. */
  lead: "Écrits par des contributeurs ou publiés par leur source, non vérifiés par AlpiSafe.",
  adviceTitle: "Recommandations du parc",
  adviceNote: "Texte écrit avec la fiche. Il peut signaler une fermeture de saison. Il ne dit pas l’état du jour.",
  sentOfficial: ({ paca, hg }: { paca: boolean; hg: boolean }) =>
    `Quand le rectangle cherché touche la zone de ${[paca && "Chemins des Parcs", hg && "la Haute-Garonne"].filter(Boolean).join(" ou de ")}, il part aussi, par le serveur d’AlpiSafe, chez ${[paca && "DataSud", hg && "le Département de la Haute-Garonne"].filter(Boolean).join(" ou chez ")}.`,
  closuresTitle: "Fermetures et déviations (Suisse)",
  sentSwiss: "En Suisse, au Liechtenstein et près d’eux, France comprise, le rectangle part aussi chez geo.admin.ch, directement depuis ton appareil.",
  /** Ce qui a été demandé à chaque source, pour la phrase de liste vide. */
  searched: { c2c: "camptocamp", osm: "OpenStreetMap", ch: "La Suisse à pied" },
  /** Ligne de liste : la cotation d’OpenStreetMap sans sa correspondance, qui est dans la fiche. */
  gradeShort: (value: string, scale: string) => {
    if (scale === "piste:difficulty (OpenStreetMap)") return `${value} (OpenStreetMap)`;
    if (scale === "via_ferrata_scale (OpenStreetMap)" && /^[0-6]$/.test(value)) return `${value} sur l’échelle OpenStreetMap 0 à 6`;
    return `${value} · ${scale}`;
  },
  swissCut: (shown: number, total: number) => `La Suisse à pied : ${total} itinéraires dans la zone, seuls ${shown} sont dans la liste. Déplace la carte pour chercher ailleurs.`,
  inArea: "dans la zone cherchée",
  /** `searched` : les sources qui ont répondu ; vide quand aucune, les alertes le disent déjà. `official` : les itinéraires sans position, à la fin. */
  found: (count: number, center: { lat: number; lng: number }, searched: string, official = 0) => {
    const where = `dans un rectangle de 10 km autour du centre ${[center.lat, center.lng].map((v) => v.toFixed(4).replace(".", ",")).join(", ")}`;
    if (!count) return searched ? `Aucun itinéraire renvoyé par ${searched} ${where}. Ça ne prouve pas qu’il n’y en a pas.` : "";
    const sorted = count > official ? (official ? ", du plus proche au plus loin pour ceux qui ont une position" : ", du plus proche au plus loin") : "";
    const last = official ? ` Les itinéraires sans position sont ${count > official ? "à la fin, " : ""}sans distance au centre.` : "";
    return `${count} ${count > 1 ? "itinéraires" : "itinéraire"} dans un carré de 10 km autour du centre${sorted} : l’ordre ne dit rien de leur qualité.${last}`;
  },
  /** Complètent les textes de `fr.routes` pour les chemins seuls et La Suisse à pied. */
  sheetBusy: { "osm-way": "Le serveur OpenStreetMap est saturé, réessaie dans un moment.", ch: "geo.admin.ch reçoit trop de demandes, réessaie dans un moment.", off: "Trop de demandes à la fois pour ce jeu, réessaie dans un moment." },
  noTraceSheet: { "osm-way": "Aucun tracé reçu pour ce chemin. Rien n’est dessiné sur la carte.", ch: "Aucun tracé reçu de geo.admin.ch. Rien n’est dessiné sur la carte.", off: "Aucun tracé reçu pour ce sentier. Rien n’est dessiné sur la carte." },
  sheetSource: { "osm-way": "Voir le chemin source sur OpenStreetMap (nouvel onglet)", ch: "Voir sur map.geo.admin.ch (nouvel onglet)", off: "Voir le jeu chez son éditeur (nouvel onglet)" },
  showNoLength: (count: number) => `Montrer aussi les itinéraires sans longueur dans la liste reçue (la fiche peut en donner une) : ${count}`,
  mixedLengths: "Longueurs annoncées ou calculées : elles ne se comparent pas toujours.",
  lengthMin: "Longueur minimum (km)",
  lengthMax: "Longueur maximum (km)",
};
