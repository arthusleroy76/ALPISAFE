/** Seuls textes du matériel que « Relire » charge. */
const lines = (count: number) => `${count} ${count > 1 ? "lignes" : "ligne"}`;

export const frPorteursRelire = {
  title: "Matériel",
  open: (count: number) => `Checklist : ${lines(count)} non ${count > 1 ? "cochées" : "cochée"}.`,
  unheld: (count: number) => `${lines(count)} sans porteur noté.`,
  dva: (count: number, total: number) => `DVA non déclaré pour ${count} ${count > 1 ? "personnes" : "personne"} sur ${total}.`,
};
