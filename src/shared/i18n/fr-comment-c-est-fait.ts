/** Textes de « Comment c’est fait ». À part de `fr.ts`, chargé par toutes les pages. Les chiffres viennent du code. */
export const frCommentCEstFait = {
  title: "Comment c’est fait",
  description: "Qui fait AlpiSafe, comment ses chiffres sont calculés, ce qui a été corrigé et comment signaler une erreur.",
  summary: {
    qui: "Qui le fait",
    calculs: "Ce qu’AlpiSafe calcule",
    reprend: "Ce qu’il reprend des autres",
    jamais: "Ce qu’il ne fait jamais",
    corrections: "Corrections",
    signaler: "Signaler une erreur",
  },
  who: {
    intro: "AlpiSafe est créé par un particulier, avec des outils d’IA. Il ne néglige en aucun cas la sécurité ni les sources des informations :",
    commitments: [
      "chaque donnée reprise d’un service indique d’où elle vient, et sa date quand le service la donne avec elle ;",
      "une donnée qui manque est dite manquante, jamais remplacée par une supposition ;",
      "le site ne donne ni feu vert ni note de risque.",
    ],
    limit: "Cela ne garantit pas qu’une information ou un calcul soit juste : le service officiel fait foi, et AlpiSafe ne remplace ni l’expérience ni un guide.",
    links: { legal: "Mentions légales", sources: "Sources et données", safety: "Sécurité et limites" },
  },
  limitLabel: "Limite :",
  calculations: {
    schedule: {
      title: "Horaire",
      apart: "Les montées et les descentes de ta trace sont calculées à part, puis additionnées.",
      formula: "Avec les règles du Club alpin allemand, on prend le plus long des deux temps, à plat ou en dénivelé, plus la moitié de l’autre. swisstopo les additionne. La durée est arrondie à 5 minutes.",
      other: (flatKmH: number, ascentMH: number, descentMH: number) =>
        `Autres activités : règle du Club alpin allemand seule (${flatKmH} km/h à plat, ${ascentMH} m de montée et ${descentMH} m de descente par heure).`,
      ownPace: "Si tu changes les vitesses, ce sont les tiennes qui comptent, quelle que soit l’activité : sa règle, dont la descente à ski au tiers, ne s’applique plus.",
      uncounted: "Le retour n’est compté que s’il est dans ta trace. En alpinisme, escalade et via ferrata, l’horaire ne compte ni l’assurage, ni l’encordement, ni les rappels, ni l’attente.",
      hiking: "Randonnée.",
      ski: "Ski.",
      read: (day: string) => `Règles lues le ${day} :`,
    },
    climb: {
      title: "Dénivelé",
      rules: (thresholdM: number) => [
        `Un écart d’altitude n’est compté qu’à partir de ${thresholdM} m depuis le dernier point retenu, pour écarter le bruit.`,
        "Après une coupure de la trace ou un trou d’altitude, le dénivelé de l’intervalle n’est pas compté. La distance est mesurée à plat, d’un point au suivant.",
      ],
      limit: "Les altitudes viennent du fichier ou d’un modèle de relief. Un autre outil peut annoncer un autre total pour la même sortie.",
    },
    slopes: {
      title: "Pentes et orientations",
      rules: (n: { map: number; aspect: number; steep: number; windowM: number }) => [
        `La carte des pentes colore le terrain à partir de ${n.map}° : carte de l’IGN en France, calcul d’AlpiSafe sur le relief ailleurs.`,
        `L’orientation d’un versant n’est donnée qu’à partir de ${n.aspect}° : en dessous, elle se lit mal.`,
        `Dans « Préparer une sortie », les portions de ta trace où le terrain atteint ${n.steep}° sont listées d’après un modèle de relief.`,
        `La couleur du profil dit autre chose : la raideur du chemin, en %, sur ${n.windowM} m.`,
      ],
      limit: "La liste des portions et le profil ne regardent que sous la trace : rien sur les pentes au-dessus ou autour. Une portion non listée n’est pas hors d’atteinte : une plaque peut se déclencher à distance. Un modèle de relief ne voit ni les petites ruptures de pente ni la neige : un passage court et raide peut manquer.",
    },
    bulletin: {
      title: "Bulletin d’avalanche face à ta trace",
      rules: (aspect: number) => [
        `Une portion de ta trace est mise en évidence quand un même problème du bulletin en cours de validité pour sa zone cite l’orientation du versant et l’altitude. Sous ${aspect}°, l’orientation n’est pas lue : aucune portion n’est mise en évidence, même au pied d’une pente raide.`,
        "Sans altitude publiée, seule l’orientation compte, et l’écran le dit. Quand une borne est la limite de la forêt, que le relief ne donne pas, les portions qui en dépendent ne sont pas mises en évidence, même si le bulletin les vise peut-être.",
      ],
      limit: "Le bulletin décrit une région, pas une pente. Un problème publié sans orientation n’est pas croisé. Aucune portion en évidence ne veut pas dire aucun danger.",
    },
    ice: {
      title: "Repère de gel",
      rules: (days: number, minHours: number) => [
        `La température de l’air calculée par un modèle (Open-Meteo) à l’altitude du départ ou à celle que tu tapes, sinon à celle du relief, sur ${days} tranches de 24 h : minimum, maximum et heures sous 0 °C.`,
        `Une tranche avec moins de ${minHours} heures connues est dite incomplète.`,
      ],
      limit: "Ni une mesure ni l’état de la glace : ce repère ne voit ni l’exposition, ni l’eau, ni le vent. Il vaut pour l’altitude demandée et une maille de plusieurs kilomètres : une cascade plus haute ou plus basse n’est pas décrite.",
    },
    levels: {
      title: "Météo par altitude",
      rules: (n: { span: number; gap: number; step: number }) => [
        `Avec une trace qui couvre au moins ${n.span} m de dénivelé, la prévision est demandée à son point bas, à son point haut et, s’il y en a un à ${n.gap} m au moins des deux, à un point intermédiaire.`,
        `Sinon : au lieu choisi, à l’altitude du relief, puis ${n.step} m et ${2 * n.step} m plus haut.`,
      ],
      limit: "C’est un calcul de modèle, pas une mesure ni les conditions d’une crête ou d’un couloir. Open-Meteo ne dit pas quelles valeurs il ajuste à l’altitude : dans nos essais, la température changeait, mais le vent, les précipitations, la neige et l’isotherme restaient ceux de la même maille.",
    },
  },
  taken: [
    "Bulletins d’avalanche, vigilances, mesures de stations, commentaires : ils viennent de services ou de contributeurs extérieurs. AlpiSafe ne les vérifie pas et ne les note pas.",
    "Certaines valeurs sont converties, arrondies ou traduites. La page Sources dit lesquelles, avec les licences.",
  ],
  never: [
    "Il ne classe aucune sortie ni aucun itinéraire par sécurité, et ne désigne pas un modèle météo comme le bon.",
    "Il ne présente pas une absence d’information comme une absence de danger.",
  ],
  corrections: {
    intro: "Des erreurs qui se voyaient à l’écran, avec la date de mise en ligne de la correction. Liste tenue à la main depuis le 27 décembre 2026 : elle n’est pas complète.",
    was: "Ce qui était faux :",
    now: "Maintenant :",
  },
  report: {
    text: "Le message part de ta messagerie : le site ne voit ni le message ni ton adresse. Une seule personne lit ces messages, sans délai garanti.",
    emergency: "Ce n’est pas un canal de secours : en cas d’urgence, appelle le 112.",
    link: "Écrire pour signaler une erreur",
    address: "Sans messagerie sur cet appareil, écris à",
    subject: "AlpiSafe : une erreur à signaler",
    body: "Page concernée (adresse) :\n\nCe qui est faux :\n\nCe que dit la source (avec son adresse) :\n\nDate à laquelle tu l’as vu :\n",
  },
  elsewhere: "Comment c’est fait : calculs, corrections et signalement d’une erreur",
};
