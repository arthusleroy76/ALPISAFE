/** La liste des refuges de refuges.info : à part de `fr.ts`, pour ne peser que sur les écrans qui la montrent. */
import type { HutArea } from "@/features/refuges/logique/refuges";

export const hutListTexts = {
  lead: "Refuges, gîtes, cabanes et abris de refuges.info, surtout dans les Alpes françaises.",
  sent: "refuges.info est un service collaboratif. Quand tu lances la recherche, un rectangle autour de la zone part chez refuges.info, jamais ta trace ; ouvrir une fiche lui envoie son numéro.",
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
  access: "Vérifie l’ouverture auprès du refuge. Un refuge ouvert ne rend pas son accès praticable.",
  onMap: "Montrer les hébergements trouvés sur la carte",
  back: "Revenir à la liste",
  show: "Voir sur la carte",
  sheetAsking: "Demande de la fiche…",
  sheetFailed: "La fiche n’a pas pu être lue. Reviens à la liste et réessaie, ou ouvre-la sur refuges.info.",
  modified: (date: string) => `Fiche modifiée le ${date}. Ce n’est pas la date d’une vérification sur place.`,
  noDate: "Date de modification inconnue.",
  missing: "La période d’ouverture, les tarifs et la réservation n’ont pas de champ dans ces données : cherche-les dans le texte, ou demande au refuge.",
  openingNotLoaded: "La période d’ouverture déclarée n’a pas pu être chargée. Recharge la page pour réessayer, ou demande au refuge.",
  missingWithOsm: "Les tarifs n’ont pas de champ dans les données de refuges.info, ni la période d’ouverture ni la réservation : ces deux dernières sont cherchées à part dans OpenStreetMap, sous « Ouverture déclarée ». Pour le reste, lis le texte ou demande au refuge.",
  sentOpening: "Ouvrir une fiche envoie aussi la position du refuge à Overpass (le service qui lit OpenStreetMap), pour y chercher la période d’ouverture déclarée.",
  commentsTitle: "Commentaires de refuges.info",
  commentsCredit: "Écrit par un visiteur, non vérifié. La date est celle du commentaire, pas forcément celle de la visite. refuges.info, CC BY-SA 2.0.",
  commentWritten: (date: string | null, days: number) => (date === null ? "date illisible" : `écrit le ${date} (${days === 0 ? "aujourd’hui" : `il y a ${days} jour${days > 1 ? "s" : ""}`})`),
  commentsAsking: "Demande des commentaires…",
  commentsFailed: "Les commentaires n’ont pas pu être lus.",
  commentsNone: "Aucun commentaire.",
  commentsTruncated: "D’autres commentaires existent : lis-les sur refuges.info.",
  commentsBy: (author: string | null) => (author ? `Par ${author}` : "Auteur non indiqué"),
  commentsMore: "Lire ce long commentaire",
  commentsLink: "Voir le message sur refuges.info",
};
