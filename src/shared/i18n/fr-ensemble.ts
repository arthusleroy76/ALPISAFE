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
  button: "Voir l’écart entre les scénarios",
  sent: (lat: string, lng: string) => `Au clic, ces coordonnées partent chez Open-Meteo : ${lat}, ${lng}.`,
  asking: "Demande en cours…",
  busy: "Service occupé, réessaie plus tard.",
  failed: "Les scénarios ne répondent pas, ou leur réponse est illisible.",
  outside: "ICON-EU ne couvre pas ce point.",
  gusts: "Rafales, la plus forte du jour",
  precipitation: "Précipitations, cumul du jour",
  extremes: (range: string, members: number) => `Prévu : ${range} selon les ${members} scénarios du modèle.`,
  trimmed: (cut: number, range: string) => `Sans les ${cut} plus bas et les ${cut} plus hauts : ${range}.`,
  limits: "Chaque fourchette vient des scénarios d’un seul modèle : elle ne dit pas l’écart avec les autres. Rafales et précipitations : ICON-EU, maille d’environ 6,5 km. Une maille n’est ni une crête ni un couloir.",
  noDay: "Pas de journée complète dans les scénarios.",
  method: "Calculé par AlpiSafe pour chaque scénario : la rafale la plus forte, le cumul de précipitations et le cumul de neige de la journée entière, heures passées comprises.",
  snow: (day: string, low: string, high: string, members: number, model: string) =>
    `Neige fraîche, cumul du ${day} : de ${low} à ${high} cm selon les ${members} scénarios du modèle ${model}.`,
  snowTrimmed: (cut: number, low: string, high: string) =>
    `${cut === 1 ? "Sans le plus bas et le plus haut" : `Sans les ${cut} plus bas et les ${cut} plus hauts`} : de ${low} à ${high} cm.`,
  noSnow: (members: number, day: string) => `Aucun des ${members} scénarios ne donne de neige le ${day}. Ils peuvent se tromper ensemble.`,
  snowMesh: (elevation: string | null) => (elevation === null ? "Calculé pour une maille d’altitude inconnue." : `Calculé pour une maille à ${elevation} m.`),
  snowLimits: "Ce n’est pas la hauteur au sol : le vent déplace la neige. Heure de calcul des scénarios de neige : non connue.",
  snowNone: "Neige fraîche : aucun scénario pour ce jour.",
  snowFailed: "Neige fraîche : les scénarios n’ont pas répondu pour ce jour.",
  warning: "Un écart entre scénarios n’est pas une probabilité vérifiée : les scénarios peuvent se tromper ensemble.",
  run: (run: string) => `Dernier calcul d’ICON-EU : ${run}`,
  unknownRun: "heure inconnue",
  asked: (moment: string) => `Demandée le ${moment}`,
  model: "Rafales et précipitations : ICON-EU (Deutscher Wetterdienst)",
};
