/** Textes du bloc « Les 14 derniers jours », téléchargés à son ouverture seulement. Phrases de l'avis montagne du 28/12/2026. */
export const pastDaysTexts = {
  intro: "Ce que le modèle a calculé pour les 14 derniers jours, aujourd’hui compris jusqu’à l’heure en cours, aux altitudes de ta trace.",
  button: "Voir les 14 derniers jours",
  asking: "Demande en cours…",
  busy: "Trop de demandes au service météo : patiente une minute, puis relance.",
  failed: "Les derniers jours n’ont pas pu être lus. Rien n’est affiché à la place.",
  pick: "Altitude",
  roles: { low: "Point bas", mid: "Intermédiaire", high: "Point haut", ground: "Point", above: "Au-dessus" },
  level: (role: string, altitude: string) => `${role}, ${altitude} m`,
  lastSnow: ({ total, from, to, atLeast, started, hour }: { total: string; from: string; to: string; atLeast: boolean; started: boolean; hour: string | null }) => {
    const amount = `${atLeast ? "au moins " : ""}${total} cm`;
    const running = hour && `en cours ou partielle, jusqu’à ${hour}`;
    const period = started
      ? `${amount}, chute peut-être commencée avant le ${from}, ${running ?? `dernier jour compté le ${to}`}`
      : running ? `${amount} depuis le ${from}, ${running}` : `${amount} ${from === to ? `le ${from}` : `du ${from} au ${to}`}`;
    return `Dernière chute d’après le modèle : ${period}. Compte les jours avec au moins 1 cm (seuil d’AlpiSafe).`;
  },
  snowUnknown: "La dernière chute ne peut pas être établie : la neige manque.",
  partialTotal: "Total partiel : la neige manque pour certaines heures, pendant ces jours ou depuis. Il a pu neiger davantage, ou plus tard.",
  partialNone: "La neige manque pour certaines heures : ce constat est partiel.",
  nightOngoing: "La nuit en cours n’est pas comptée.",
  dateChanged: "La date a changé depuis cette demande.",
  again: "Relire les 14 derniers jours",
  noSnow: "Aucun jour avec au moins 1 cm de neige dans ce calcul sur 14 jours. Cela ne dit pas l’état de la neige au sol.",
  during: (speed: string, date: string, from: string | null) => `Pendant ces jours : rafale la plus forte calculée ${speed} km/h, le ${date}${from ? `, venant de ${from}` : ""}.`,
  since: (speed: string, date: string, from: string | null) => `Depuis : rafale la plus forte calculée ${speed} km/h, le ${date}${from ? `, venant de ${from}` : ""}.`,
  windCaveat: "Ces valeurs ne disent ni où la neige a été déplacée ni si elle est stable. Lis le bulletin d’avalanche, rubrique des problèmes.",
  nights: (below: number, counted: number) => `Nuits avec un minimum sous 0 °C (du coucher au lever du soleil) : ${below} sur ${counted}.`,
  uncounted: (n: number) => (n > 1 ? `${n} nuits ne sont pas comptées : des heures manquent.` : "1 nuit n’est pas comptée : des heures manquent."),
  missing: (n: number) => `Heures manquantes à cette altitude : ${n}. Elles ne sont pas remplacées.`,
  list: (altitude: string) => `Jour par jour à ${altitude} m, du plus récent au plus ancien`,
  until: (hour: string) => `jusqu’à ${hour}`,
  snow: (amount: string) => `neige ${amount}`,
  rain: (amount: string) => `pluie ${amount}`,
  air: (min: string, max: string) => `mini ${min} °C, maxi ${max} °C`,
  gust: (speed: string, from: string | null) => `rafale ${speed} km/h${from ? ` de ${from}` : ""}`,
  freezing: (min: string, max: string) => (min === max ? `isotherme 0 °C à ${min} m` : `isotherme 0 °C de ${min} à ${max} m`),
  absent: { snow: "neige non fournie", rain: "pluie non fournie", air: "température non fournie", gust: "rafale non fournie", freezing: "isotherme 0 °C non fourni" },
  hoursMissing: (n: number) => `${n} h manquantes`,
  limits: [
    "Calcul d’un modèle, pas une mesure. La série est assemblée à partir de calculs successifs.",
    "La maille lisse le relief : ce n’est ni ton versant ni ton couloir.",
    "La neige calculée n’est pas la hauteur au sol : elle ne tient compte ni du tassement, ni de la fonte, ni du vent.",
    "Le vent est calculé à 10 m au-dessus de la maille. Il n’est pas corrigé pour l’altitude : ce n’est pas le vent d’une crête.",
  ],
  source: (moment: string) => `Open-Meteo (CC BY 4.0), modèles ICON du Deutscher Wetterdienst, valeurs arrondies. Demandé le ${moment}.`,
} as const;
