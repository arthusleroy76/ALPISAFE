/**
 * Textes de `/fr/essai`, les missions données aux volontaires du questionnaire.
 * Conception : `docs/superpowers/specs/2026-12-30-essai-volontaires-design.md`.
 */

const prepare = { href: "/fr/preparer", label: "Préparer une sortie" };

export const frEssai = {
  title: "Essayer AlpiSafe",
  description: "Cinq missions à faire chez toi pour dire ce qui bloque dans AlpiSafe.",
  summary: { avant: "Avant de commencer", missions: "Choisis une mission", retour: "Raconte ton essai" },
  before: [
    "N’envoie rien à ton proche ni à ton groupe : c’est un essai. Relis seulement le message et la fiche.",
    "Une seule mission suffit. Arrête-toi au bout d’un quart d’heure, même sans avoir fini : savoir où tu t’es arrêté est déjà une réponse.",
    "Fais-la chez toi, sur l’appareil qui te sert d’habitude à préparer tes sorties.",
    "La page ne dit pas où cliquer. Si tu ne trouves pas, c’est le site qu’il faut corriger.",
    "Aucun compte à créer : la sortie que tu prépares est gardée sur ton appareil.",
  ],
  warning: "AlpiSafe est un prototype : des données manquent, d’autres peuvent être fausses. Ne décide pas d’une vraie sortie avec cet essai. Pour une vraie sortie, lis les services officiels : météo et vigilance, bulletin d’avalanche dès qu’il peut y avoir de la neige, Vigicrues près d’une rivière, arrêtés d’accès. Ils ne couvrent pas tout.",
  noteLabel: "À noter :",
  missions: [
    {
      key: "encadrer",
      title: "J’encadre des sorties",
      goal: "Prépare pour un groupe une sortie que tu connais bien. Retrouve la météo du point haut, le bulletin d’avalanche et un refuge, puis obtiens la fiche ou le message que tu donnerais aux participants, sans l’envoyer.",
      note: "ce que tu serais quand même allé vérifier sur un autre site.",
      from: prepare,
    },
    {
      key: "donnees",
      title: "Je veux les données brutes",
      goal: "Pour un sommet que tu connais, compare ce que plusieurs modèles annoncent à la même heure. Cherche ensuite une hauteur de neige mesurée par une station, et une autre calculée par un modèle.",
      note: "une valeur dont tu n’as pas trouvé la source, la date ou l’altitude.",
      from: { href: "/fr/carte/outils?onglet=meteo", label: "Ouvrir la météo sur la carte" },
    },
    {
      key: "itineraire",
      title: "Je cherche un itinéraire à mon niveau",
      goal: "Trouve un itinéraire dans une cotation que tu pratiques déjà, puis prépare le sac pour ce jour-là.",
      note: "un mot, un chiffre ou une cotation que tu as dû deviner.",
      from: { href: "/fr/carte/outils", label: "Ouvrir les outils de la carte" },
    },
    {
      key: "sans-neige",
      title: "Je sors sans neige",
      goal: "Prépare une randonnée, une grande voie ou un trail. Cherche l’horaire estimé, ce que la météo annonce sur les orages, et ce que le site dit ou ne sait pas sur les accès. Si une rivière est proche, regarde les stations de débit.",
      note: "ce que ces écrans ne t’apprennent pas, et ce qui manque pour ton activité.",
      from: prepare,
    },
    {
      key: "solo",
      title: "Je pars souvent en solo",
      goal: "Prépare une sortie et le message pour le proche qui donnerait l’alerte si tu ne rentrais pas, sans l’envoyer. Ensuite, toujours chez toi, passe en mode avion et rouvre ta sortie.",
      note: "ce que tu n’as pas retrouvé sans réseau.",
      from: prepare,
    },
  ],
  report: "Raconter cette mission",
  /** Noms accessibles : les mêmes liens reviennent à chaque mission. Le texte visible y reste, en tête. */
  startName: (label: string, mission: string) => `${label}, mission « ${mission} »`,
  reportName: (mission: string) => `Raconter cette mission : « ${mission} »`,
  questionsIntro: "Quatre questions :",
  questions: [
    "As-tu réussi : oui, en partie ou non ?",
    "Où as-tu hésité ?",
    "Un écran, un mot ou une couleur pouvait-il faire penser « on peut y aller » ou « pas de danger ici » ? Lequel ?",
    "Qu’as-tu voulu faire sans pouvoir ?",
  ],
  send: [
    "Le lien de chaque mission ouvre ta messagerie avec ces questions. Le site ne voit ni ton message ni ton adresse ; une seule personne le lit, sans délai garanti.",
    "N’y mets ni information de santé, ni numéro de téléphone, ni nom d’une autre personne.",
    "Une erreur qui pourrait tromper quelqu’un en montagne passe avant tout le reste : écris-la, même sans finir la mission.",
    "Ce n’est pas un canal de secours : en cas d’urgence, appelle le 112.",
  ],
  address: "Sans messagerie sur cet appareil, écris à",
  mail: {
    subject: (mission: string) => `AlpiSafe, essai : ${mission}`,
    device: "Appareil et navigateur :",
    time: "Temps passé :",
    note: "À noter :",
  },
};

export type Mission = (typeof frEssai.missions)[number];
