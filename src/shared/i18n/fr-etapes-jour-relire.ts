/** Les journées dans « Relire » : à part du bloc de saisie, que la page hors ligne n'embarque pas. */
const split = (days: number, chosen: number) => `Sortie de ${days} jours, nuits notées : ${chosen} sur ${days - 1}.`;

export const frEtapesJour = {
  day: (day: number) => `Jour ${day}`,
  leg: (from: string, to: string) => `De ${from} à ${to}.`,
  start: (clock: string) => `Départ ${clock}.`,
  arrival: (when: string, nextDay: boolean) => `Arrivée estimée : ${when}${nextDay ? " (après minuit)" : ""}.`,
  noStart: "Départ non noté : arrivée non estimée.",
  unsplit: (days: number, chosen: number) => `${split(days, chosen)} Arrivées non estimées : revois-les à l’étape Repli.`,
  sheetUnsplit: (days: number, chosen: number) => `${split(days, chosen)} La trace n’est pas découpée par jour : ni durée ni arrivée par journée.`,
  noComparison: "Sur plusieurs jours, les heures limites ne sont pas comparées à l’horaire.",
};
