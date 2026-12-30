/** La recherche d'un lieu par son nom : à part de `fr.ts`, pour ne peser que sur les écrans qui cherchent. */
import type { QueryProblem, SearchArea, SearchSource } from "@/shared/recherche-lieux/places";

export const searchTexts = {
  sources: { ign: "France (IGN)", osm: "Alpes, Pyrénées, Corse (OSM)" } satisfies Record<SearchSource, string>,
  /** Ce qui est couvert et ce qui part, dit avant l'envoi. */
  lead: {
    ign: "Alpes, Pyrénées et Corse, en France.",
    osm: "Alpes, Pyrénées et Corse, Andorre comprise, données OpenStreetMap plus ou moins complètes.",
  } satisfies Record<SearchSource, string>,
  /** `viaC2c` : camptocamp est aussi cherché, par le serveur d'AlpiSafe (recherche d'itinéraires par nom). */
  sent: {
    ign: (viaC2c: boolean) =>
      `Quand tu lances la recherche, le texte tapé est envoyé à l’IGN${viaC2c ? ", et à camptocamp par le serveur d’AlpiSafe pour ses itinéraires" : ""}. Rien ne part pendant que tu tapes.`,
    osm: (viaC2c: boolean) =>
      `Quand tu lances la recherche, le texte tapé est envoyé à Photon, un service public de komoot${viaC2c ? ", et à camptocamp par le serveur d’AlpiSafe pour ses itinéraires" : ""}. Rien ne part pendant que tu tapes.`,
  } satisfies Record<SearchSource, (viaC2c: boolean) => string>,
  credit: {
    ign: "Résultats : © IGN, Géoplateforme.",
    osm: "Résultats : © contributeurs OpenStreetMap (ODbL), recherche Photon par komoot.",
  } satisfies Record<SearchSource, string>,
  searching: "Recherche en cours…",
  found: (count: number) => `${count} ${count > 1 ? "lieux trouvés" : "lieu trouvé"}. Vérifie la commune avant de te fier au résultat.`,
  nothing: {
    ign: (query: string) => `Rien trouvé pour « ${query} » en France. Essaie « Alpes, Pyrénées, Corse (OSM) » ou un nom plus court.`,
    osm: (query: string) => `Rien trouvé pour « ${query} » dans OpenStreetMap. Essaie un autre nom, par exemple dans la langue du pays.`,
  } satisfies Record<SearchSource, (query: string) => string>,
  refused: {
    "too-short": "Tape au moins trois caractères.",
    "too-long": "Raccourcis ta recherche : 200 caractères au plus.",
    "bad-start": "Commence par une lettre ou un chiffre.",
  } satisfies Record<QueryProblem, string>,
  busy: "Le service reçoit trop de demandes : patiente quelques secondes, puis relance la recherche.",
  failed: "La recherche n’a pas répondu. Vérifie ta connexion et relance-la. La carte et les massifs restent disponibles.",
  partial: {
    alpes: "La recherche côté Alpes n’a pas répondu : des lieux peuvent manquer. Relance la recherche.",
    pyrenees: "La recherche côté Pyrénées n’a pas répondu : des lieux peuvent manquer. Relance la recherche.",
    corse: "La recherche côté Corse n’a pas répondu : des lieux peuvent manquer. Relance la recherche.",
  } satisfies Record<SearchArea, string>,
  marked: (name: string) => `Repère posé : ${name}. Un lieu trouvé n’est ni un itinéraire ni un accès vérifié.`,
  /** Itinéraires camptocamp dont le nom correspond : un second groupe de résultats, indépendant des lieux. */
  routes: {
    list: "Itinéraires camptocamp trouvés",
    found: (count: number) => `${count} ${count > 1 ? "itinéraires camptocamp trouvés" : "itinéraire camptocamp trouvé"} pour ce nom.`,
    nothing: (query: string) => `Rien trouvé chez camptocamp pour « ${query} ».`,
    busy: "camptocamp reçoit trop de demandes à la fois : ses itinéraires manquent à la liste. Patiente une minute, puis relance.",
    failed: "camptocamp n’a pas répondu, ou sa réponse est illisible : les lieux restent disponibles.",
    credit: "Itinéraires : © contributeurs de camptocamp.org (CC BY-SA).",
  },
};
