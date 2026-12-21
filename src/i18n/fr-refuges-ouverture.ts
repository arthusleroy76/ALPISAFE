/**
 * Textes de la période d'ouverture déclarée des refuges. À part de `fr.ts`, qui part avec toutes les pages
 * (budget de poids de `tests/e2e/performance.spec.ts`).
 */
export const frOuverture = {
  opening: {
    title: "Ouverture déclarée",
    asking: "Demande à OpenStreetMap…",
    failed: "La période d’ouverture n’a pas pu être lue chez OpenStreetMap (Overpass). Rouvre la fiche pour réessayer, ou demande au refuge.",
    noMatch: "Inconnue : aucun objet d’OpenStreetMap ne correspond à ce refuge sans doute possible.",
    unknown: "Inconnue",
    reservation: (value: string | null) => {
      const known: Record<string, string> = { required: "obligatoire", recommended: "conseillée", no: "pas de réservation", yes: "possible", members_only: "réservée aux membres" };
      // Une valeur inattendue est recopiée, jamais dite inconnue.
      return `Réservation : ${value === null ? "inconnue" : Object.hasOwn(known, value) ? known[value] : value}`;
    },
    contradiction: (state: string) => `Attention : refuges.info indique « ${state} », ce qui contredit la période déclarée dans OpenStreetMap. Ne compte pas sur cette période, vérifie auprès du refuge.`,
    written: (raw: string) => `Écrit ainsi dans OpenStreetMap : ${raw}`,
    website: (host: string) => `Site du refuge : ${host} (nouvel onglet)`,
    booking: (host: string) => `Réserver sur ${host} (nouvel onglet)`,
    matched: (name: string | null) => `Source : OpenStreetMap, objet rapproché : ${name ?? "sans nom"}.`,
    modified: (date: string) => `Objet modifié le ${date} : ce n’est pas la date à laquelle la période a été vérifiée.`,
    noDate: "Date de modification inconnue.",
    link: "Voir l’objet sur OpenStreetMap (nouvel onglet)",
    caveat: "La période déclarée peut être ancienne ou fausse : vérifie auprès du refuge avant de partir.",
    credit: "© les contributeurs d’OpenStreetMap, licence",
  },
  faitOpening: "La période d’ouverture et la réservation déclarées dans OpenStreetMap, avec la date de l’objet, quand un seul correspond au refuge : une déclaration à vérifier, pas un état du jour.",
};
