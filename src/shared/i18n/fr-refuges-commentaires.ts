/** Les commentaires de refuges.info dans la synthèse : à part, chargés avec leur bloc. */
const pointsRead = (count: number) => (count === 1 ? "dans le point lu" : `dans les ${count} points lus`);

export const commentTexts = {
  read: "Lire les commentaires de refuges.info",
  sent: "À ta demande, un rectangle autour de ta trace, élargi de 5 km, part chez refuges.info, puis les numéros des points proches. Jamais ta trace.",
  asking: "Demande des commentaires…",
  title: "Derniers commentaires sur refuges.info à moins de 5 km de ta trace, à vol d’oiseau",
  failed: "refuges.info n’a pas répondu : les commentaires ne sont pas lus.",
  /** `read` : le nombre de points lus quand ils ne le sont pas tous, sinon `null`. La phrase ne porte alors que sur eux. */
  none: (read: number | null) => `Aucun commentaire sur refuges.info ${read === null ? "à moins de 5 km de ta trace" : pointsRead(read)}.`,
  quiet: (date: string, read: number | null) =>
    `Aucun commentaire daté sur refuges.info, ${read === null ? "à moins de 5 km de ta trace" : pointsRead(read)}, depuis le ${date}. Cela ne dit rien du terrain.`,
  one: (point: string, written: string, author: string | null) => `${point} : commentaire ${written}${author ? ` par ${author}` : ", auteur non indiqué"}.`,
  partial: (read: number, near: number) => `Commentaires lus pour les ${read} points les plus proches, sur ${near}.`,
  cut: "refuges.info a coupé la liste des points : certains ne sont pas lus.",
  photos: "Les envois de photo sans texte ne sont pas comptés.",
  credit: "Écrit par un visiteur, non vérifié. La date est celle du commentaire, pas forcément celle de la visite. refuges.info, CC BY-SA 2.0.",
  link: "Voir le message sur refuges.info (nouvel onglet)",
  licence: "Texte de la licence CC BY-SA 2.0 (nouvel onglet)",
};
