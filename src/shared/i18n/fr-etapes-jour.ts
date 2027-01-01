/** Les nuits et les journées d'une sortie de plusieurs jours, dans « Préparer ». */
const nights = (count: number) => `${count} nuit${count > 1 ? "s choisies" : " choisie"}`;

export const frNuits = {
  intro: "Choisis où tu dors parmi tes points de passage, juste au-dessus. AlpiSafe ne sait pas si on peut y dormir : refuge gardé ou non, place libre, bivouac permis. Vérifie-le. La nuit d’avant le départ se note à part, à l’étape Organisation.",
  full: (max: number) => `${nights(max)} : décoches-en une pour en choisir une autre.`,
  noPoints: "Aucun point de passage pour une nuit : ajoutes-en dans « Points de passage », juste au-dessus.",
  missing: (days: number, chosen: number) => `${days} jours notés, ${nights(chosen)} : il en faut ${days - 1} pour compter chaque journée. Tant que le compte n’y est pas, ni durée ni arrivée par jour.`,
  nightRemoved: (name: string) => `La nuit notée à « ${name} » est retirée avec ce point.`,
  limitNotCompared: "Sur plusieurs jours, cette heure n’est pas comparée à l’horaire.",
  firstDay: "Sur plusieurs jours, c’est le départ du jour 1. Les autres se notent à l’étape Repli.",
};

/** Les textes du bloc sur l'ancienne carte : à part de `frAtelier`, que la page hors ligne embarque. */
export const frEtapesCarte = {
  intro: "Choisis où tu dors parmi tes points de passage, à ajouter d’abord dans « Points de passage ».",
  nightsLegend: (max: number) => `Nuits (${max} au plus, une par fin de journée)`,
  noPoints: "Aucun point de passage où dormir : ajoute-en d’abord.",
  full: (max: number) => `${max} nuits choisies : décoches-en une pour en choisir une autre.`,
  caption: "Une journée après l’autre, d’après tes vitesses",
  mismatch: (stages: number, days: number) => `Tu as noté ${days} jours et choisi ${stages - 1} nuit${stages - 1 > 1 ? "s" : ""} : ${stages} étape${stages > 1 ? "s" : ""} sont calculées.`,
};
