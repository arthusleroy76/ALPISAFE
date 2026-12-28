/** Modèles à maille fine et écart entre scénarios : textes à part de `fr.ts`. */
export const ensembleTexts = {
  fine: "Modèles à maille fine (33 h à 5 jours selon le modèle)",
  fineNote: "Mailles de 1 à 2,1 km, portées courtes. Une maille fine reste une moyenne de zone, pas la mesure d’une crête ou d’un couloir.",
  cells: { beyond: "hors portée du modèle", "not-provided": "non fourni par ce modèle", uncovered: "—", missing: "n. f." },
  uncovered: "ne couvre pas ce point",
  /** Température et rafales : toujours avec le nombre de modèles qui ont une valeur à l'heure citée. */
  diverge: (range: string, count: number, total: number) =>
    count === total ? `les ${count} modèles divergent (${range})` : `les modèles divergent (${range}), avec ${count} modèles sur ${total} qui ont une valeur à cette heure`,
  close: (range: string, count: number, total: number) =>
    `écart faible entre les ${count} modèles${count === total ? "" : ` sur ${total} qui ont une valeur à cette heure`} (${range}) ; ils peuvent se tromper ensemble`,
  atWidest: (value: string, hour: string) => `${value}, à ${hour}, écart le plus grand du jour`,
  at: (value: string, hour: string) => `${value}, à ${hour}`,
  /** Journée coupée : les heures passées du jour en cours, ou la fin de la prévision, manquent. */
  cut: {
    left: (hours: number) => (hours === 1 ? "de l’heure restante" : `des ${hours} h restantes`),
    shown: (hours: number) => (hours === 1 ? "de l’heure affichée" : `des ${hours} h affichées`),
  },
  atWidestCut: (value: string, hour: string, cut: string) => `${value}, à ${hour}, écart le plus grand ${cut}`,
  cutTotal: (label: string, cut: string, range: string, models: number) => `${label}, cumul ${cut} : ${range} selon les ${models} modèles.`,
  varyingValue: (range: string) => `${range} selon l’heure`,
  /** `count` nul : le nombre de modèles change d'une heure à l'autre. */
  same: (count: number | null, total: number, value: string) =>
    `les ${count === null ? "modèles" : count === total ? `${count} modèles` : `${count} modèles sur ${total}`} donnent la même valeur sur les heures comparées (${value}) ; ils peuvent se tromper ensemble`,
  partial: (compared: number, hours: number) => `Comparaison possible sur ${compared} h sur ${hours} seulement.`,
  varying: (fewest: number, most: number) => `De ${fewest} à ${most} modèles selon l’heure.`,
  thresholds: (temperature: number, gusts: number) => `Seuils d’affichage fixés par AlpiSafe : ${temperature} °C et ${gusts} km/h.`,
  totalLabel: { precipitation: "Précipitations", snowfall: "Neige fraîche" },
  total: (label: string, range: string, models: number, hours: number) => `${label}, cumul du jour : ${range} selon les ${models} modèles qui couvrent les ${hours} h.`,
  commonTotal: (label: string, common: number, hours: string, models: number, range: string) =>
    `${label}, cumul sur ${common} h sur ${hours}, heures communes à ${models} modèles : ${range}.`,
  outOf: { left: (hours: number) => `les ${hours} h restantes`, shown: (hours: number) => `les ${hours} h affichées` },
  title: "Écart entre les scénarios",
  button: "Voir l’écart entre les scénarios d’ICON-EU (DWD)",
  sent: (lat: string, lng: string) => `Au clic, ces coordonnées partent chez Open-Meteo : ${lat}, ${lng}.`,
  asking: "Demande en cours…",
  busy: "Service occupé, réessaie plus tard.",
  failed: "Les scénarios ne répondent pas, ou leur réponse est illisible.",
  outside: "ICON-EU ne couvre pas ce point.",
  gusts: "Rafales, la plus forte du jour",
  precipitation: "Précipitations, cumul du jour",
  extremes: (range: string, members: number) => `Prévu : ${range} selon les ${members} scénarios du modèle.`,
  trimmed: (cut: number, range: string) => `Sans les ${cut} plus bas et les ${cut} plus hauts : ${range}.`,
  limits: "Ces scénarios viennent tous d’ICON-EU : ils ne disent pas l’écart avec les autres modèles. Maille d’environ 6,5 km : ni une crête ni un couloir.",
  noDay: "Pas de journée complète dans les scénarios.",
  method: "Calculé par AlpiSafe pour chaque scénario : la rafale la plus forte et le cumul de précipitations de la journée entière, heures passées comprises.",
  warning: "Un écart entre scénarios n’est pas une probabilité vérifiée : les scénarios peuvent se tromper ensemble.",
  run: (run: string) => `Dernier calcul : ${run}`,
  unknownRun: "heure inconnue",
  asked: (moment: string) => `Demandée le ${moment}`,
  model: "ICON-EU (Deutscher Wetterdienst)",
};
