/** La part du groupe qui passe par « Relire », à part : la page sans réseau la charge. */
export const GROUP_TITLE = "Le groupe face à la course";

export const frGroupeRelire = {
  about: { exposed: "le terrain exposé", crampons: "le piolet et les crampons", rope: "l’encordement", crevasse: "l’entraînement au secours en crevasse", dva: "l’entraînement DVA", climb: "le plus grand dénivelé", altitude: "l’altitude atteinte", grade: "la cotation" },
  nothing: "Rien de noté, facultatif.",
  glacier: "La trace traverse un glacier.",
  missing: (list: string) => `Rien de noté : ${list}.`,
  item: (about: string, missing: number, total: number) => `${about} (${missing} sur ${total})`,
  roles: (list: string) => `Personne n’est noté pour : ${list}.`,
  roleNames: { trace: "la trace hors ligne", corde: "apporter la corde", alerte: "l’alerte" },
  kit: {
    title: "Matériel",
    open: (count: number) => `Checklist : ${count} ${count > 1 ? "lignes non cochées" : "ligne non cochée"}.`,
    unheld: (count: number) => `${count} ${count > 1 ? "lignes" : "ligne"} sans porteur noté.`,
    dva: (count: number, total: number) => `DVA non déclaré pour ${count} ${count > 1 ? "personnes" : "personne"} sur ${total}.`,
  },
};
