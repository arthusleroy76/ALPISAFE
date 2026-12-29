/** Textes des vigilances officielles. Les phrases sur la montagne viennent de l'avis du 28/12/2026. */
const COLOURS = { 2: "jaune", 3: "orange", 4: "rouge" } as const;
/** Numéros `awareness_type` de MeteoAlarm. */
const TYPES: Record<number, string> = {
  1: "vent", 2: "neige et verglas", 3: "orages", 4: "brouillard", 5: "fortes chaleurs", 6: "grand froid", 7: "vagues et submersion",
  8: "feux de forêt", 9: "avalanches", 10: "pluie", 12: "inondations", 13: "pluie et inondations",
};

export const vigilanceTexts = {
  sent: "Au clic, seul le numéro du département part, vers le relais d’AlpiSafe. MeteoAlarm ne reçoit rien de toi.",
  button: "Voir les vigilances",
  asking: "Demande en cours…",
  title: (level: 2 | 3 | 4, type: number) => `Vigilance ${COLOURS[level]} ${TYPES[type] ?? "(phénomène non reconnu)"}`,
  period: (from: string, to: string) => `Du ${from} au ${to}`,
  issued: (at: string, sender: string) => `Émise le ${at} par ${sender}`,
  instruction: "Consignes de Météo-France",
  definition: "Définition du niveau par Météo-France",
  avalanche: [
    "Vigilance avalanches de Météo-France : une alerte pour le public, sur les massifs d’un département. Elle ne remplace pas le bulletin d’estimation du risque d’avalanche du massif.",
    "Les niveaux orange et rouge visent de nombreux départs spontanés. Leur absence ne dit rien des avalanches qu’un passage peut déclencher : lis le bulletin.",
  ],
  none: (area: string, days: string[], at: string) => `Aucune vigilance jaune, orange ou rouge lue pour ${area}, pour le ${days.join(" et le ")}, dans le flux MeteoAlarm, le ${at}. Cela ne dit rien du danger en montagne.`,
  partly: (day: string) => `Les vigilances ne vont pas encore jusqu’au ${day} : la suite de ta sortie n’est pas lue.`,
  ongoing: "En cours aujourd’hui, avant ta sortie :",
  tooFar: (day: string) => `Les vigilances ne vont pas encore jusqu’au ${day} : rien à lire pour ta sortie.`,
  failed: "Vigilances non lues : le flux n’a pas répondu. Regarde www.meteoalarm.org.",
  expired: "Lues il y a plus de sept minutes : redemande-les.",
  oldFeed: (at: string) => `Flux ancien : sa dernière mise à jour date du ${at}.`,
  outside: "Ce bloc ne lit que les vigilances de France métropolitaine. Ailleurs, regarde www.meteoalarm.org.",
  read: (area: string, at: string) => `Départements lus : ${area}. Flux lu le ${at}.`,
  scope: "Une vigilance vaut pour un département ou une zone, pas pour une crête ni une pente.",
  disclaimer: "Time delays between this website and the www.meteoalarm.org website are possible. For the most up-to-date awareness information as published by the participating National Meteorological and Hydrological Services, please refer to www.meteoalarm.org.",
  disclaimerFr: "Un décalage avec www.meteoalarm.org est possible. L’information à jour des services météo nationaux est sur www.meteoalarm.org.",
  source: "Source : METEO-FRANCE, redistribuée par MeteoAlarm (EUMETNET), conditions équivalentes à CC BY 4.0.",
};
