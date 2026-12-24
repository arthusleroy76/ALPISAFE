/** Textes de la partie Skitour : un fichier à part, chargé avec elle seulement. */
const none = "non renseigné";
const count = (n: number) => (n > 1 ? `${n} topos` : `${n} topo`);

export const frSkitour = {
  title: "Topos de ski sur Skitour",
  sent: "Au clic, le centre de la recherche, arrondi à environ 1 km, part chez Skitour par le serveur d’AlpiSafe.",
  search: "Chercher les topos de ski sur Skitour",
  asking: "Demande à Skitour…",
  failed: "Skitour ne répond pas, ou sa réponse est illisible.",
  busy: "Skitour : trop de demandes pour l’instant. Patiente, puis relance.",
  retry: "Réessayer",
  found: (shown: number, total: number) => {
    if (!total) return "Aucun topo renvoyé par Skitour près de ce point. Cela ne prouve pas qu’il n’y en a pas.";
    return total > shown ? `${shown} topos affichés sur ${total}, du départ le plus proche au plus loin.` : `${count(total)}, du départ le plus proche au plus loin.`;
  },
  list: "Topos de Skitour",
  none,
  massif: (value: string | null) => `Massif : ${value ?? none}`,
  start: (name: string | null, altitude: string | null, distance: string | null) =>
    `Départ : ${name ?? none} · altitude ${altitude ?? "non renseignée"} · ${distance ? `à ${distance} du centre` : "distance non renseignée"}`,
  heightDiff: (value: string | null) => `Dénivelé : ${value ?? none}`,
  orientation: (value: string | null) => `Orientation : ${value ?? "non renseignée"}`,
  grades: (ski: string | null, difficulty: string | null, exposure: string | null) =>
    [
      `Ski : ${ski ? `${ski} (échelle ski de Skitour, 1 à 5)` : "non coté"}`,
      `Difficulté : ${difficulty ? `${difficulty} (échelle de Skitour)` : none}`,
      `Exposition : ${exposure ? `${exposure} (échelle de Skitour)` : none}`,
    ].join(" · "),
  summit: (name: string, altitude: string | null) => `${name} · altitude ${altitude ?? "non renseignée"}`,
  summits: "Sommets",
  author: (name: string | null) => `Auteur du topo : ${name ?? none}`,
  page: "Lire le topo sur Skitour",
  outings: "Sorties récentes",
  noOutings: "Aucune sortie renvoyée par Skitour pour ce topo.",
  outing: (day: string | null) => `Sortie du ${day ?? "jour non renseigné"}`,
  outingsOnly: "Dates et liens seulement : textes et photos restent chez Skitour (CC BY-NC-ND 4.0).",
  notToday: "Une sortie récente ne dit rien des conditions du jour.",
  newTab: (label: string) => `${label} (nouvel onglet)`,
  attribution: "Topo-guide © contributeurs de Skitour",
  licence: "CC BY-SA 4.0",
  /** Page « Sources et données », quand la clé est posée. */
  source: {
    use: "Topos de ski de randonnée proches du centre de la recherche, au clic : nom, massif, départ, dénivelé, orientation, cotations, sommets et auteur ; des sorties, la date et le lien seulement",
    provider: "© Contributeurs de Skitour, relayé par le serveur d’AlpiSafe",
    licence: "Topo-guide CC BY-SA 4.0 ; sorties et photos CC BY-NC-ND 4.0, jamais recopiées",
  },
  privacyTitle: "Ce qui part quand tu demandes les topos de Skitour",
  privacy:
    "Rien ne part sans clic. Le centre de la recherche, arrondi à environ 1 km, est transmis à Skitour par le serveur d’AlpiSafe ; à l’ouverture d’un topo, seul son numéro part. Skitour ne voit ni ton adresse de connexion ni ta trace. Ses réponses sont gardées une heure dans la mémoire du serveur.",
};
