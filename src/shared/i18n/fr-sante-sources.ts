/** État des sources, sur `/fr/sources` : textes à part de `fr.ts`, chargés seulement au clic. */
export const sourceHealthTexts = {
  summaryLabel: "État des sources",
  title: "État des sources relayées",
  intro: "AlpiSafe redemande ici chaque source qu’il relaie, par le même chemin que tes lectures. Une réponse reçue dit que le service a répondu, pas que sa donnée est juste ni récente : la date de chaque bulletin et de chaque mesure reste écrite à côté de la donnée.",
  scope: "Ce test porte sur la météo, la neige, les avalanches et les webcams : ni les fonds de carte, ni la recherche, ni les itinéraires, ni les refuges, ni les cours d’eau n’y sont.",
  button: "Tester les sources maintenant",
  loading: "Test des sources en cours…",
  failed: "L’état des sources n’a pas pu être lu. Réessaie dans une minute.",
  relayed: "Relayées par AlpiSafe",
  browser: "Lues par ton navigateur",
  state: {
    ok: (time: string) => `a répondu à ${time}`,
    failed: (time: string) => `n’a pas répondu (essai à ${time})`,
    off: "éteinte dans AlpiSafe",
    untested: "non testée ici, pour ne pas entamer son quota",
    browser: "lue par ton navigateur : AlpiSafe ne voit pas son état",
  },
  /** Fin de phrase au singulier puis au pluriel. */
  counted: {
    ok: ["a répondu", "ont répondu"],
    failed: ["n’a pas répondu", "n’ont pas répondu"],
    off: ["est éteinte", "sont éteintes"],
    untested: ["n’est pas testée", "ne sont pas testées"],
  },
  limit: (time: string) => `Test fait par le serveur qui a répondu à cette page, à ${time}. Une réponse peut dater de dix minutes, d’une heure pour certaines sources : AlpiSafe garde chaque lecture pour ne pas surcharger les services.`,
};
