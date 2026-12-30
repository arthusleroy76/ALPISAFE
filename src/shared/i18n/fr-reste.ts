/** Textes de « Reste à voir », sur « Mes préparations ». */
export const frReste = {
  title: "Reste à voir",
  none: "Aucune prévision ni bulletin gardés.",
  forecast: (moment: string, age: string) => `Prévision lue ${moment}, ${age}.`,
  top: (moment: string, age: string) => `Valeurs au point haut lues ${moment}, ${age}.`,
  bulletin: (service: string, moment: string, age: string) => `Bulletin ${service} lu ${moment}, ${age}.`,
  expired: "Sa validité est passée.",
  notCovered: "Il ne couvre pas le jour de ta sortie.",
  zone: (label: string, moment: string, age: string) => `${label}, lue ${moment}, ${age} :`,
  topStale: "Elles ne correspondent plus à la sortie.",
  age: { now: "il y a moins d’une heure", hours: (n: number) => `il y a ${n} h`, days: (n: number) => `il y a ${n} jours` },
  notValidation: "Ce n’est pas une validation de la sortie.",
  line: (steps: string) => `Reste à voir : ${steps}.`,
};
