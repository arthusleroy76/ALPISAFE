/** Textes de La Suisse à pied et des fermetures, à part de `fr.ts` : « Préparer » ne les charge pas. */
export const frClosures = {
  lead: "Chemins de randonnée de Suisse et du Liechtenstein. Au clic, le rectangle qui entoure le tracé part chez geo.admin.ch.",
  ask: "Chercher les signalements",
  asking: "Demande des signalements…",
  failed: "geo.admin.ch n’a pas répondu, ou sa réponse est illisible : les signalements n’ont pas été lus.",
  busy: "geo.admin.ch reçoit trop de demandes : les signalements n’ont pas été lus. Réessaie dans un moment.",
  outside: "Ce tracé est hors de la zone couverte : rien n’a été demandé.",
  near: (count: number, meters: number) => `${count} ${count > 1 ? "signalements" : "signalement"} à moins de ${meters} m de ce tracé.`,
  none: (meters: number) =>
    `Aucune fermeture ni déviation signalée à moins de ${meters} m de ce tracé. Seuls les signalements transmis à Suisse Rando figurent ici : cela ne dit rien de l’état réel du chemin.`,
  noneCut: (meters: number) => `Aucun des signalements reçus n’est à moins de ${meters} m de ce tracé.`,
  farther: (count: number, meters: number) => `${count} ${count > 1 ? "autres signalements" : "autre signalement"} dans le rectangle du tracé, à plus de ${meters} m`,
  cut: "La liste reçue est coupée : d’autres signalements peuvent manquer.",
  from: (provider: string) => `Transmis par : ${provider}.`,
  official: "Voir sur map.geo.admin.ch (nouvel onglet)",
  more: "Page citée par la source (nouvel onglet)",
  german: "Texte allemand d’origine",
  source: (day: string) =>
    `Source : OFROU, cantons, SuisseMobile et Suisse Rando (Opendata BY), lue le ${day}. L’éditeur ne garantit ni l’exactitude, ni l’exhaustivité, ni l’actualité de ces données.`,
  disclaimer: "Remarque de Suisse Rando sur l’exhaustivité (nouvel onglet)",
};

export const frTraces = {
  /** Remplace `fr.routes.lead` quand La Suisse à pied est branchée : tout ne vient pas de contributeurs. */
  lead: "Écrits par des contributeurs ou publiés par leur source, non vérifiés par AlpiSafe.",
  closuresTitle: "Fermetures et déviations (Suisse)",
  sentSwiss: "En Suisse et au Liechtenstein, le rectangle part aussi chez geo.admin.ch, directement depuis ton appareil.",
  /** Ce qui a été demandé à chaque source, pour la phrase de liste vide. */
  searched: { c2c: "camptocamp", osm: "OpenStreetMap", ch: "La Suisse à pied" },
  copies: (count: number) => `${count} ${count > 1 ? "tracés OpenStreetMap recopiés de camptocamp ne sont pas répétés" : "tracé OpenStreetMap recopié de camptocamp n’est pas répété"}.`,
  swissCut: (shown: number, total: number) => `La Suisse à pied : ${total} itinéraires dans la zone, seuls ${shown} sont dans la liste. Déplace la carte pour chercher ailleurs.`,
  inArea: "dans la zone cherchée",
    /** `searched` : les sources qui ont répondu ; vide quand aucune, les alertes le disent déjà. */
    found: (count: number, center: { lat: number; lng: number }, searched: string) => {
      const where = `dans un rectangle de 10 km autour du centre ${[center.lat, center.lng].map((v) => v.toFixed(4).replace(".", ",")).join(", ")}`;
      if (count) return `${count} ${count > 1 ? "itinéraires" : "itinéraire"} dans un carré de 10 km autour du centre, du plus proche au plus loin : l’ordre ne dit rien de leur qualité.`;
      return searched ? `Aucun itinéraire renvoyé par ${searched} ${where}. Ça ne prouve pas qu’il n’y en a pas.` : "";
    },
  /** Complètent les textes de `fr.routes` pour les chemins seuls et La Suisse à pied. */
  sheetBusy: { "osm-way": "Le serveur OpenStreetMap est saturé, réessaie dans un moment.", ch: "geo.admin.ch reçoit trop de demandes, réessaie dans un moment." },
  noTraceSheet: { "osm-way": "Aucun tracé reçu pour ce chemin. Rien n’est dessiné sur la carte.", ch: "Aucun tracé reçu de geo.admin.ch. Rien n’est dessiné sur la carte." },
  sheetSource: { "osm-way": "Voir le chemin source sur OpenStreetMap (nouvel onglet)", ch: "Voir sur map.geo.admin.ch (nouvel onglet)" },
  lackLength: "sans longueur",
  lengthMin: "Longueur minimum (km)",
  lengthMax: "Longueur maximum (km)",
};
