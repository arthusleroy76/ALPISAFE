/** Filtre des itinéraires de la zone dans « Préparer ». Ces textes n'arrivent qu'avec lui. */
const s = (count: number) => (count > 1 ? "s" : "");

export const frFiltres = {
  unrated: "sans cotation dans la source",
  scale: "Cotation à filtrer",
  allScales: "Toutes",
  difficulty: "Difficulté",
  other: "Autres indications (pas une difficulté)",
  caveat: "Rester sous un degré ne dit pas qu’un itinéraire est à ta portée. Une seule échelle est filtrée : lis les autres indications sur la fiche.",
  showUnrated: (count: number) => `Montrer aussi les itinéraires sans degré connu sur cette échelle : ${count}`,
  unknownGrade: "Sans cotation, la difficulté est inconnue : ça ne veut pas dire facile.",
  summary: (passing: number, total: number, active: number) =>
    active ? `${active} filtre${s(active)} actif${s(active)} · ${passing} sur ${total} ${passing > 1 ? "passent" : "passe"}` : "Aucun filtre",
  passing: (passing: number, total: number, shown: number) =>
    `${passing} itinéraire${s(passing)} ${passing > 1 ? "passent" : "passe"} tes filtres sur ${total} reçu${s(total)} ; ${shown} affiché${s(shown)}.`,
  noneOfOne: "Le seul itinéraire reçu ne correspond pas à tes filtres : élargis-les ou réinitialise-les.",
};
