/** « Le groupe face à la course » : des faits et des manques, jamais un niveau jugé. */

export const frGroupe = {
  optional: "Facultatif. AlpiSafe met côte à côte ce que la course demande et ce que tu notes. Il ne juge le niveau de personne.",
  local: "Les réponses par personne restent sur cet appareil : elles ne partent ni dans la préparation donnée, ni dans la copie de tes sorties, ni dans ton compte, ni dans le lien du programme, ni dans le GPX ou la fiche. « Relire » reprend seulement des nombres, sans prénom. Retirer un prénom efface ses réponses.",
  noHealth: "AlpiSafe ne demande ni santé ni fatigue du jour.",
  notComplete: "Mise en regard non complète : la course peut demander autre chose.",
  done: "« Déjà fait » ne dit ni quand, ni si c’était encadré.",
  empty: "Ajoute les prénoms du groupe, le tien aussi, pour noter ce que chacun a déjà fait.",
  missingCode: "Ce bloc n’a pas pu se charger. Réessaie avec du réseau.",

  persons: "Ce que chacun a déjà fait",
  unset: "Non renseigné",
  answers: { fait: "Déjà fait", jamais: "Pas encore" },
  climb: "Plus grand dénivelé positif en une journée, 3 derniers mois (m)",
  altitude: "Altitude maximale atteinte (m)",
  scale: "Référentiel de cotation",
  grade: "Plus haute cotation déjà faite",
  noActivityGrade: "Choisis l’activité à l’étape Lieu et date pour noter une cotation.",
  skills: { exposed: "Terrain exposé", crampons: "Piolet et crampons", rope: "Encordement sur glacier", crevasse: "Entraînement au secours en crevasse", dva: "Entraînement DVA" },
  rolesLegend: "Rôle pour cette sortie",
  roles: { trace: "La trace hors ligne", corde: "Apporter la corde", alerte: "L’alerte" },

  facing: "Face à la course",
  count: (count: number) => `${count} prénom${count > 1 ? "s" : ""} dans la liste du groupe. Si le tien n’y est pas, compte-toi en plus.`,
  size: {
    alpinisme: {
      text: "Le CAS cite 2 à 6 comme taille idéale d’un groupe et déconseille de partir seul.",
      source: { label: "CAS, « Safety when mountaineering » (en anglais, sans date), lu le 29 décembre 2026", url: "https://www.sac-cas.ch/en/training-and-safety/safety/safety-when-mountaineering/" },
    },
    randonnee: {
      text: "Le CAS rappelle que, seul, un petit incident peut vite devenir une urgence.",
      source: { label: "CAS, « Safety when hiking » (en anglais, sans date), lu le 29 décembre 2026", url: "https://www.sac-cas.ch/en/training-and-safety/safety/safety-when-hiking/" },
    },
  },
  ski: {
    text: "Ski de randonnée : le SLF et ses partenaires comptent DVA, pelle et sonde dans l’équipement avalanche standard.",
    source: { label: "SLF, « Caution Avalanches! » (en anglais, 2022)", url: "https://www.slf.ch/fileadmin/user_upload/SLF/Lawinen/Lawinenkunde_und_Praevention/KAT/20221218_Lawinenfolder_e-web.pdf" },
  },
  hikeSource: { label: "CAS, échelle de cotation de la randonnée (08/08/2023)", url: "https://www.sac-cas.ch/fileadmin/Ausbildung_und_Sicherheit/Tourenplanung/Alpinmerkbl%C3%A4tter/20230808_CAS_echelle_cotation_randonnee_final.pdf" },
  copiedGrades: (list: string) => `Cotations lues sur camptocamp, à vérifier : ${list}. AlpiSafe ne convertit aucune échelle.`,
  copiedSource: "Fiche camptocamp",
  nothingNoted: (missing: number, total: number, about: string) => `${missing} sur ${total} sans rien de noté sur ${about}.`,
  notedAs: (name: string, value: string) => `${name} : ${value}`,

  steep: "Des passages à 30° ou plus sont lus sous la trace. AlpiSafe ne regarde pas au-dessus et ne sait pas s’il y aura de la neige.",
  exposed: {
    escalade: "Escalade : AlpiSafe ne lit pas l’exposition des passages.",
    "via-ferrata": "Via ferrata : AlpiSafe ne lit pas l’exposition des passages.",
    alpinisme: "Alpinisme : des passages exposés ou une arête sont possibles, AlpiSafe ne les lit pas.",
    randonnee: "Randonnée T4 à T6 : le CAS demande d’avoir l’habitude des passages exposés. AlpiSafe ne lit pas l’exposition des passages.",
  },
  climbCourse: (value: string, days: number, partial?: boolean) => `Course : ${value} D+, d’après le tracé${days > 1 ? `, sur ${days} jours au total` : ""}${partial ? " (altitude incomplète)" : ""}.`,
  altitudeCourse: (value: string, partial?: boolean) => `Point haut du tracé : ${value}${partial ? " (altitude incomplète)" : ""}.`,
  gradeCourse: (grade: string, scale: string) => `Cotation notée pour la course : ${grade} (${scale}).`,
  otherScale: (grade: string, scale: string) => `${grade} (${scale}, autre référentiel : non comparée)`,
  noRole: { trace: "Personne n’est noté pour la trace hors ligne.", corde: "Personne n’est noté pour apporter la corde.", alerte: "Personne n’est noté pour l’alerte." },
  role: (role: string, names: string) => `${role} : ${names}`,

  lack: {
    track: "Sans tracé : ni dénivelé, ni point haut, ni glacier, ni pentes.",
    reading: "Lecture de la trace…",
    unreadable: "La trace jointe n’a pas pu être lue : ni dénivelé ni point haut.",
    elevation: "Le tracé n’a pas d’altitude : ni dénivelé ni point haut.",
    terrain: "Terrain sous la trace pas lu : glacier et pentes non mis en regard.",
    stale: "Le terrain gardé a été lu pour un autre tracé : glacier et pentes non mis en regard.",
    glacier: "Lecture des glaciers incomplète : la traversée d’un glacier n’est pas connue.",
    slopes: "Pentes sous la trace pas lues en entier.",
    activity: "Activité pas choisie : cotation et terrain exposé non mis en regard.",
    grade: "La sortie ne porte aucune cotation de la course.",
  },
  go: { lieu: "Étape Lieu et date", terrain: "Lire le terrain à l’étape Conditions" },

};
