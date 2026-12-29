/** Textes des webcams, communs à la carte complète et à la page Météo : chacune dit quel point elle demande. */
type Asked = {
  /** Ce qui part chez Windy, en sujet de phrase. */
  sent: string;
  around: string;
  outside: string;
  /** Complément de « à 15 km autour ». */
  of: (point: { lat: number; lng: number }) => string;
  from: string;
};

function webcamTexts(asked: Asked) {
  return {
    title: "Webcams",
    sent: `Webcams recensées par Windy, dans les Alpes et les Pyrénées. Quand tu lances la recherche, ${asked.sent} par le serveur d’AlpiSafe. Les images se chargent ensuite directement chez Windy, qui voit ton adresse de connexion.`,
    around: asked.around,
    asking: "Demande des webcams…",
    failed: "Webcams indisponibles : Windy ne répond pas, ou sa réponse est illisible.",
    busy: "Trop de demandes de webcams à la fois : patiente une minute, puis relance.",
    outside: asked.outside,
    list: "Webcams trouvées",
    found: (shown: number, total: number, point: { lat: number; lng: number }, at: string) => {
      const where = `à 15 km autour ${asked.of(point)}, demande du ${at}`;
      if (!shown) return `Aucune webcam active renvoyée par Windy ${where}. Cela ne prouve pas qu’il n’y en a pas.`;
      const some = total > shown ? ` (sur ${total} annoncées)` : "";
      return `${shown} ${shown > 1 ? "webcams" : "webcam"}${some} ${where}.`;
    },
    alt: (title: string) => `Dernière image de la webcam ${title}`,
    distance: (value: string) => `à ${value} ${asked.from}`,
    dated: (at: string) => `Image du ${at} (heure de ton appareil)`,
    noDate: "Date de l’image inconnue",
    old: "Image ancienne : elle ne dit rien des conditions actuelles",
    expired: "Image indisponible ou adresse expirée : relance la recherche.",
    limit: "Une webcam montre un seul angle à un instant donné : ce n’est ni une observation du terrain ni un feu vert.",
  };
}

export type WebcamTexts = ReturnType<typeof webcamTexts>;

export const mapWebcamTexts = webcamTexts({
  sent: "le centre de la carte, arrondi à environ 1 km, part chez Windy",
  around: "Voir les webcams autour du centre",
  outside: "Ce centre de carte est hors des Alpes et des Pyrénées : déplace la carte, puis relance.",
  of: (point) => `de ${[point.lat, point.lng].map((v) => v.toFixed(2).replace(".", ",")).join(", ")}`,
  from: "du centre",
});

export function placeWebcamTexts({ kind, name }: { kind: string; name: string }): WebcamTexts {
  const massif = kind === "massif";
  return webcamTexts({
    sent: massif ? "le centre approximatif du massif, arrondi à environ 1 km, part chez Windy" : "la position du lieu choisi, arrondie à environ 1 km, part chez Windy",
    around: massif ? "Voir les webcams autour du centre du massif" : "Voir les webcams autour de ce lieu",
    outside: `${massif ? "Ce massif" : "Ce lieu"} est hors des Alpes et des Pyrénées, les seules zones de cette recherche : change de lieu.`,
    of: () => (massif ? `du centre du massif ${name}` : `du lieu choisi, ${name}`),
    from: massif ? "du centre du massif" : "du lieu choisi",
  });
}
