/** « Qui porte quoi » : lu par le bloc « Matériel » et par la fiche. */
export const frPorteurs = {
  title: "Qui porte quoi",
  by: (names: string) => `porté par ${names}`,
  nobody: "personne de noté",
  who: (line: string) => `Qui porte : ${line}`,
  nothing: "rien de noté",
  unheld: (count: number) => `Sans porteur noté : ${count} ${count > 1 ? "lignes" : "ligne"}.`,
  note: "Une note d’organisation, sur cet appareil et dans ce que tu enregistres : AlpiSafe ne dit pas si la répartition convient.",
};
