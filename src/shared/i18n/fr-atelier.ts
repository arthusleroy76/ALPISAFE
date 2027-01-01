import type { GpxWarningCode } from "@/shared/gpx/types";

/** Textes des blocs de l’atelier de sortie et de sa fiche, hors de `fr.ts` : ils ne chargent qu’avec les écrans qui les lisent. */
export const frAtelier = {
  demoNotice: "Trace fictive de démonstration : une boucle géométrique qui ne suit aucun chemin. Ne l'utilise pas pour une sortie.",
  outing: {
    empty: "Importe d’abord une trace : l’horaire et la préparation de la sortie partent d’elle.",
  },
  steps: {
    gapsTitle: "À renseigner ici",
    gapsNote: "Ne dit rien du danger de ta sortie : AlpiSafe ne le connaît pas.",
    nothingToAsk: "Rien à renseigner ici. Cela ne dit rien du danger de ta sortie.",
    conditions: "AlpiSafe ne sait pas si tu as lu la météo et le bulletin d’avalanche : consulte-les à la source, le jour du départ et la veille.",
    previous: (label: string) => `Précédent : ${label}`,
    next: (label: string) => `Suivant : ${label}`,
  },
  schedule: {
    noElevation: "Pas d’horaire estimé : ce fichier n’a pas d’altitude. La distance seule donnerait une durée trompeuse.",
    caution: "Estimation, pas une promesse : elle ne compte ni la technique, ni la neige, ni l’altitude, ni la fatigue, ni la taille du groupe. Garde de la marge.",
    partialElevation: "Altitude incomplète : la durée est probablement sous-estimée.",
    gap: "La coupure de la trace n’est pas comptée : ajoute le temps pour la franchir.",
    straightLines: "Route en lignes droites : la distance réelle est probablement plus grande, et la durée peut être plus longue ou plus courte.",
    severalDays: "Sur plusieurs jours, pas d’heures de passage : ces durées couvrent toute la trace.",
    method: "Pour la montée, puis pour la descente, le Club alpin allemand (norme DIN 33466) prend le plus long du temps à plat et du temps vertical, plus la moitié de l’autre ; swisstopo additionne les deux. AlpiSafe regroupe toutes les montées, puis toutes les descentes. Un replat compte avec la pente qui suit, ou avec la dernière en fin de trace : un long plateau peut demander plus de temps. Les pauses s’ajoutent, réparties au prorata de la marche.",
  },
  rating: {
    pickActivity: "Choisis l’activité pour voir ses échelles.",
    noScale: "Non précisé ou autre échelle",
    allDegrees: "Tous les degrés",
    read: "Lire l’échelle publiée",
    summarised: "Explications résumées par AlpiSafe : le texte publié fait foi. Une cotation ne dit rien des conditions du jour.",
    unchecked: "AlpiSafe ne vérifie pas les cotations. Un degré ne dit ni les conditions du jour, ni un danger.",
    compareNote: "Deux échelles différentes ne se comparent pas : un degré n’a de sens que dans la sienne.",
    badYear: "Une année à quatre chiffres, pas dans le futur.",
    age: "Une source de cinq ans ou plus est signalée ancienne (seuil provisoire).",
  },
  compare: {
    notRated: "Une des deux traces n’a pas de cotation reconnue : la difficulté ne se compare pas.",
    otherScale: "Référentiels différents : ces deux degrés ne se comparent pas.",
    noElevation: (which: "main" | "variant" | "both") =>
      `${{ main: "La trace principale n’a", variant: "La variante n’a", both: "Aucune des deux traces n’a" }[which]} pas d’altitude : montée, descente, pente et durée ne se comparent pas.`,
    slope: "La pente est celle de la trace, d’après ses altitudes : elle ne dit rien du terrain autour ni des passages délicats.",
    sameRoute: "Si les deux traces ne couvrent pas le même parcours, distance, montée, descente et durée ne se comparent pas.",
    uncheckedTitle: "Ce qu’AlpiSafe n’a vérifié pour aucune des deux",
    unchecked: ["Fermetures officielles", "Passages raides ou délicats signalés par un topo", "Abris et refuges, et leur accès", "Météo", "Bulletin d’avalanche et neige", "Points d’eau"],
    noRanking: "AlpiSafe ne classe pas les deux traces : plus courte ou moins raide sur ces données ne veut pas dire moins dangereuse.",
  },
  details: {
    area: "Secteur",
    areaHelp: "Massif, vallée ou sommet, comme tu le dirais à quelqu’un. Ça sert à te repérer : AlpiSafe n’en déduit rien.",
    pastDate: "Cette date est passée : vérifie-la.",
    /** Comptes allumés : la sortie copiée dans le compte emporte la liste des prénoms. */
    party: (accounts: boolean) => accounts
      ? "Un prénom suffit. La liste reste dans ce navigateur, avec la sortie si tu l’enregistres, sauf si tu demandes sa copie : avec « Garder aussi dans mon compte », les prénoms partent avec la sortie chez Supabase, qui héberge les comptes. Le groupe ne change pas l’horaire estimé."
      : "Un prénom suffit. La liste reste dans ce navigateur, avec la sortie si tu l’enregistres. Le groupe ne change pas l’horaire estimé.",
  },
  party: {
    declaration: "C’est ta déclaration : AlpiSafe ne contrôle ni les DVA ni le matériel, et ne juge pas ton équipe.",
    sheetNote: "Déclaré par les participants, non vérifié par AlpiSafe. Un contrôle se fait sur place, DVA allumés, avant de partir.",
    notSet: "Non renseigné",
    declared: "Déclaré",
    notDone: "Non fait",
  },
  checklist: {
    count: (done: number, total: number) => `${done} sur ${total} ${done > 1 ? "cochées" : "cochée"}.`,
    unknown: "Liste écrite à la main : AlpiSafe ne sait pas ce qu’il faut emporter et ne juge pas ta liste.",
    full: "La liste est pleine : retire une ligne pour en ajouter une autre.",
    models: "Un modèle garde tes lignes, sans les cases, dans ce navigateur : ni compte ni envoi. Reprendre un modèle ajoute les lignes qui manquent, sans rien retirer.",
    modelsTitle: (kept: number) => `Mes modèles (${kept})`,
    noModel: "Aucun modèle gardé sur cet appareil.",
    modelsFull: "Plus de place pour un nouveau modèle : supprimes-en un, ou reprends un nom existant pour le remplacer.",
    notKept: "Ce modèle n’a pas pu être gardé sur cet appareil (navigation privée, stockage plein ou refusé). Il ne vaudra que pour cette visite.",
    published: "Listes publiées ailleurs, à lire chez leur éditeur. AlpiSafe n’en recopie rien.",
    noPublished: "Aucune liste publiée relevée pour cette activité.",
  },
  pack: {
    unknown: "Poids saisis par toi : AlpiSafe n’estime aucun poids, ne dit pas si ton sac est trop lourd ou bien réglé, et n’additionne jamais l’estimé au pesé.",
    full: "Le sac est plein : retire une ligne pour en ajouter une autre.",
    badGrams: "Écris des grammes entiers, de 1 à 50 000, ou laisse vide.",
    gear: "Mon matériel garde les objets, leur poids et leurs dates, sans la quantité, dans ce navigateur : ni compte ni envoi. Rien n’y est mis sans ton geste.",
    since: "Mise en service",
    checked: "Vérifié par toi le",
    maker: "AlpiSafe ne dit pas si un objet peut encore servir et ne fixe aucune durée de vie : lis la notice du fabricant. La date de vérification est la tienne : elle ne dit rien de l’état aujourd’hui.",
    gearTitle: (kept: number) => `Mon matériel (${kept})`,
    noGear: "Aucun objet gardé sur cet appareil.",
    gearFull: "Plus de place dans ton matériel : oublie un objet, ou reprends un nom existant pour le remplacer.",
    notKept: "Cet objet n’a pas pu être gardé sur cet appareil (navigation privée, stockage plein ou refusé). Il ne vaudra que pour cette visite.",
  },
  turnaround: {
    late: "La durée la plus longue de l’horaire estimé atteint ou dépasse ta limite à ce point.",
    beforeStart: "Ta limite tombe avant l’heure de départ : vérifie les deux heures.",
    longest: "Même la durée la plus longue est une estimation : tu peux mettre plus longtemps. L’heure limite reste la tienne.",
  },
  stages: {
    title: "Étapes par jour",
    note: "Chaque journée est comptée à part, pauses comprises au prorata de la marche. Ne sont pas comptés : le repos, le retard de la veille, la fatigue, le poids du sac, l’altitude, la neige, les passages techniques, la marche de nuit. Garde de la marge. L’arrivée se calcule depuis le départ noté pour chaque jour, arrondie à cinq minutes : ce n’est pas une heure à tenir.",
  },
  gpxWarnings: {
    "invalid-points-skipped": "Des points aux coordonnées invalides ont été écartés.",
    "route-straight-lines": "Route GPX : les points sont reliés en ligne droite (pointillés). Ce n'est pas un chemin vérifié.",
    "sparse-points": "Points très espacés : les segments droits ne suivent pas forcément le terrain.",
    "no-elevation": "Pas d'altitude dans ce fichier : ni profil ni dénivelé.",
    "partial-elevation": "Altitude manquante sur une partie des points : le dénivelé est incomplet.",
  } satisfies Record<GpxWarningCode, string>,
} as const;
