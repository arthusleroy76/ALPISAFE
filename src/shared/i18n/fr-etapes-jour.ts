/** Les nuits et les journées d'une sortie de plusieurs jours, dans « Préparer ». */
const nights = (count: number) => `${count} nuit${count > 1 ? "s choisies" : " choisie"}`;

export const frNuits = {
  intro: "Choisis où tu dors parmi tes points de passage, juste au-dessus. Un point de passage n’est pas forcément un refuge ouvert, ni un endroit où le bivouac est permis : vérifie-le. La nuit d’avant le départ se note à part, à l’étape Organisation.",
  full: (max: number) => `${nights(max)} : décoches-en une pour en choisir une autre.`,
  noPoints: "Aucun point de passage pour une nuit : ajoutes-en dans « Points de passage », juste au-dessus.",
  missing: (days: number, chosen: number) => `${days} jours notés, ${nights(chosen)} : il en faut ${days - 1} pour compter chaque journée. D’ici là, ni durée ni arrivée par jour.`,
  nightRemoved: (name: string) => `La nuit notée à « ${name} » est retirée avec ce point.`,
  firstDay: "Sur plusieurs jours, c’est le départ du jour 1. Les autres se notent à l’étape Repli.",
};
