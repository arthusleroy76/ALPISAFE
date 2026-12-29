/** « Qui porte quoi » : lu par le bloc « Matériel » et par la fiche. */
export const frPorteurs = {
  title: "Qui porte quoi",
  by: (names: string) => `porté par ${names}`,
  nobody: "noter qui le porte",
  who: (line: string) => `Qui porte : ${line}`,
  nothing: "rien de noté",
  unheld: (count: number) => `Sans porteur noté : ${count} ${count > 1 ? "lignes" : "ligne"}.`,
  note: "Les prénoms partent dans la copie de tes sorties et dans le compte, pas dans la préparation donnée ni le lien du programme. La fiche ne les reprend que si tu le demandes. AlpiSafe ne dit pas si la répartition convient.",
};
