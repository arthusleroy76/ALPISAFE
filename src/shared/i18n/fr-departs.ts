/**
 * Textes des départs suisses, chargés avec leur bloc, après l'appui sur « Départs du jour ».
 * Les phrases sur les limites viennent de l'avis montagne du 28/12/2026 : ne pas les réécrire sans un nouvel avis.
 */
export const frDepartures = {
  sent: "La position de cet arrêt part vers transport.opendata.ch, qui garde les demandes 30 jours.",
  day: "Jour",
  window: "Journée comptée de 04:00 à 04:00 le lendemain, heure suisse.",
  badDay: (today: string) => `Choisis une date à partir du ${today} : une date vide ou passée n’est pas demandée.`,
  ask: "Demander les départs",
  asking: "Demande à transport.opendata.ch…",
  retry: "Réessayer",
  failed: "Le service d’horaires n’a pas répondu, ou sa réponse est illisible.",
  elsewhere: "Voir sur search.ch",
  elsewhereHome: "Chercher sur search.ch",
  unmatched: "Aucun arrêt correspondant à moins de 50 m dans l’horaire suisse. Cela ne dit rien des passages ici.",
  empty: "Aucun départ renvoyé pour ce jour. Cela ne dit pas s’il en passe : vérifie auprès de l’exploitant.",
  tooFar: "Date à plus de 80 jours : AlpiSafe ne demande pas ces horaires. Regarde chez l’exploitant.",
  stations: (names: string[]) => `${names.length > 1 ? "Arrêts retenus" : "Arrêt retenu"} dans l’horaire suisse : ${names.join(" ; ")}`,
  heading: (day: string) => `Passages du ${day}`,
  list: "Passages",
  time: (time: string, nextNight: boolean) => (nextNight ? `${time} (nuit suivante)` : time),
  to: (destination: string) => `vers ${destination}`,
  arrival: "arrivée",
  cancelled: "supprimé",
  delay: (minutes: number) => `Retard annoncé : ${minutes} min`,
  cut: (station: string, time: string, nextNight: boolean) => `Liste coupée : à « ${station} », des passages après ${time}${nextNight ? " (nuit suivante)" : ""} manquent.`,
  planned: "Horaire prévu, pas une garantie de passage. Neige, route fermée ou changement peuvent annuler une course, et cette liste peut ne pas le montrer. Vérifie auprès de l’exploitant avant de partir, surtout pour le retour.",
  booking: "Certaines courses se réservent, parfois la veille. Cette liste ne le signale pas : vérifie auprès de l’exploitant.",
  source: (moment: string) => `Horaires : opentransportdata.swiss, via transport.opendata.ch. Demandé le ${moment}.`,
};
