/**
 * Référentiels de cotation publiés. Chacun a été lu dans le document de son éditeur le 30 novembre 2026
 * (`docs/sources-et-licences.md`). Les explications sont résumées par AlpiSafe : le texte de l'éditeur fait foi.
 */
import type { ActivityId } from "./rating";

export type ScaleId =
  | "cas-rando" | "ffrando" | "cas-montagne" | "ffme-global" | "cas-ski"
  | "ffme-falaise" | "ffme-bloc" | "ffme-artif" | "cas-ferrata";

export type Degree = { code: string; meaning: string };
/** Place d'un degré dans sa propre échelle (`at` sur `of`) ; `at` vaut `null` pour un critère non coté. */
export type Gauge = { at: number | null; of: number; label: string };
export type Reading = Degree & { gauges: Gauge[] };

const gauge = (at: number, of: number): Gauge => ({ at, of, label: `${at} sur ${of}` });
/** Teinte (1 à 7) du dégradé pour une place : le premier degré d'une échelle prend la 1, le dernier la 7. */
export const shadeOf = (at: number, of: number): number => Math.round(((at - 1) * 6) / (of - 1)) + 1;

export type Scale = {
  id: ScaleId;
  activities: ActivityId[];
  /** Nom court, dans la liste de choix. */
  label: string;
  /** Titre du document. */
  name: string;
  publisher: string;
  /** Date telle que le document l'imprime. */
  dated: string;
  checkedOn: string;
  url: string;
  summary: string;
  limits: string;
  /** Comment s'écrit un degré. */
  writing: string;
  /** Degrés décrits un à un ; vide quand le document ne les décrit pas. */
  degrees: Degree[];
  read: (grade: string) => Reading | null;
};

const CHECKED_ON = "30 novembre 2026";
const CAS = "Club Alpin Suisse (CAS)";
const FFME = "Fédération française de la montagne et de l’escalade (FFME)";
const SAC_FILES = "https://www.sac-cas.ch/fileadmin/Ausbildung_und_Sicherheit/Tourenplanung";
const FFME_NORM = {
  name: "Norme de classement des voies et des sites naturels d’escalade",
  publisher: FFME,
  dated: "adoptée le 2 décembre 2023",
  checkedOn: CHECKED_ON,
  url: "https://www.ffme.fr/wp-content/uploads/2024/05/231202-Norme-de-classement.pdf",
};

/** Espaces retirés et tirets ramenés au signe « - » : « t 3 – » devient « t3- ». */
const compact = (grade: string) => grade.replace(/\s+/g, "").replace(/[−–—]/g, "-");

/** « PD+ » → base « PD », signe « + ». */
const split = (grade: string) => {
  const [, base = "", sign = ""] = /^([A-Z0-9]+?)([+-]?)$/.exec(compact(grade).toUpperCase()) ?? [];
  return { base, sign };
};

/** Lecture d'une échelle à degrés nommés, avec les signes que son document autorise. */
const listed = (degrees: Degree[], signs: (base: string) => string, aliases: Record<string, string> = {}) => (grade: string): Reading | null => {
  const { base, sign } = split(grade);
  const index = degrees.findIndex((degree) => degree.code === (aliases[base] ?? base));
  const found = degrees[index];
  if (!found || (sign && !signs(found.code).includes(sign))) return null;
  // « – » et « + » affinent un degré sans changer sa place.
  return { code: found.code + sign, meaning: found.meaning, gauges: [gauge(index + 1, degrees.length)] };
};

/** Lecture d'une échelle à motif, quand le document ne décrit pas chaque degré. */
const patterned = (pattern: RegExp, shape: (grade: string) => string, place: (code: string) => Gauge, meaning: string) => (grade: string): Reading | null => {
  const code = shape(compact(grade));
  return pattern.test(code) ? { code, meaning, gauges: [place(code)] } : null;
};
/** Premier chiffre d'un degré, pour les échelles que leur document ne liste pas. */
const digit = (code: string) => Number(/\d/.exec(code)?.[0]);

const degrees = (entries: Array<[string, string]>): Degree[] => entries.map(([code, meaning]) => ({ code, meaning }));

const CAS_HIKING = degrees([
  ["T1", "Chemin ou sentier bien tracé. Les endroits exposés, s’il y en a, sont très bien assurés."],
  ["T2", "Sentier continu, parfois raide. Le risque de chute n’est pas exclu."],
  ["T3", "Sentier pas toujours visible, terrain raide, passages exposés parfois équipés. Les mains peuvent aider à l’équilibre."],
  ["T4", "Traces, souvent sans chemin. Quelques passages d’escalade faciles (I), névés faciles, passages sur glacier ; risque de chute. Expérience alpine demandée."],
  ["T5", "Souvent sans chemin, terrain exposé. Escalade (I à II), névés raides, parfois du glacier. Matériel d’alpinisme à connaître."],
  ["T6", "La plupart du temps sans chemin, terrain particulièrement raide et très exposé. Passages d’escalade plus longs (II). Expérience alpine confirmée."],
]);

const CAS_ALPINE = degrees([
  ["F", "Marche facile en rocher (éboulis, arête de blocs), escalade dès le degré I ; névés faciles, pratiquement sans crevasses."],
  ["PD", "Marche le plus souvent facile, passages d’escalade simples (dès II) ; pentes en général peu raides, peu de crevasses."],
  ["AD", "Assurage nécessaire à plusieurs reprises, escalade plus longue et exposée (dès III) ; pentes plus raides, nombreuses crevasses, petite rimaye."],
  ["D", "Sens de l’itinéraire et corde bien maîtrisés, longs passages d’escalade (dès IV) ; pentes très raides, rimaye importante."],
  ["TD", "Relais constamment nécessaires dans les sections difficiles, escalade soutenue (dès V) ; terrain raide en continu."],
  ["ED", "Paroi très engagée (dès VI) ; passages très raides à verticaux, escalade sur glace."],
  ["EX", "Paroi extrêmement raide, en partie surplombante (VII et plus) ; escalade sur glace extrême. Aussi noté ABO."],
]);

const CAS_SKI = degrees([
  ["F", "Facile. Jusqu’à 30°, pas de risque de glissade, terrain doux, sans passage étroit."],
  ["PD", "Peu difficile. Dès 30° : courtes glissades possibles, qui finissent en pente douce."],
  ["AD", "Assez difficile. Dès 35° : glissades plus longues, avec risque de blessure."],
  ["D", "Difficile. Dès 40° : longues glissades, parfois vers des pentes raides, avec danger de mort."],
  ["TD", "Très difficile. Dès 45° : terrain très raide, souvent coupé de barres rocheuses, danger de mort."],
  ["ED", "Extrêmement difficile. Dès 50° : faces ou couloirs très raides, très exposés, sans repos à la descente."],
  ["EX", "Course extraordinairement difficile. Dès 55° : pentes et couloirs extrêmes, rappels parfois nécessaires."],
]);

const CAS_FERRATA = degrees([
  ["K1", "Facile. Équipement très généreux, grandes marches ou échelles."],
  ["K2", "Moyen. Rocher raide par endroits, très bien équipé ; auto-assurage conseillé."],
  ["K3", "Assez difficile. Passages raides plus longs, parfois exposés, équipement abondant ; auto-assurage nécessaire."],
  ["K4", "Difficile. Parfois vertical, courts surplombs, souvent très exposé ; de la force dans les bras."],
  ["K5", "Très difficile. Rocher extrême, souvent long et épuisant ; pour des habitués en bonne condition."],
  ["K6", "Extrêmement difficile. Longs passages verticaux peu équipés ; force, endurance et mental."],
]);

const FFME_GLOBAL = degrees(
  (["F|facile", "PD|peu difficile", "AD|assez difficile", "D|difficile", "TD|très difficile", "ED|extrêmement difficile", "ABO|abominable"] as const).map((entry) => {
    const [code, name] = entry.split("|");
    return [code, `Cotation globale : ${name}.`];
  }),
);

/** FFRandonnée : trois critères notés de 1 à 5, avec les noms de niveau du guide. */
const FFRANDO = [
  { letter: "E", name: "Effort", missing: "non coté", levels: ["facile", "assez facile", "peu difficile", "assez difficile", "difficile"] },
  { letter: "T", name: "Technicité", missing: "non cotée", levels: ["facile", "assez facile", "peu difficile", "assez difficile", "difficile"] },
  { letter: "R", name: "Risque", missing: "non coté", levels: ["faible", "assez faible", "peu élevé", "assez élevé", "élevé"] },
] as const;

/** Ce que le guide dit des deux niveaux de risque les plus hauts : à ne pas taire. */
const FFRANDO_RISK: Record<number, string> = { 4: " Le danger de mort est possible.", 5: " En cas de chute, le danger de mort est certain." };

function readFFRando(grade: string): Reading | null {
  const match = /^(?:E([1-5]))?(?:T([1-5]))?(?:R([1-5]))?$/.exec(compact(grade).replace(/[/,;]/g, "").toUpperCase());
  const values = match?.slice(1).map((value) => (value ? Number(value) : null));
  if (!values || values.every((value) => value === null)) return null;
  const parts = FFRANDO.map(({ name, missing, levels }, i) => {
    const value = values[i];
    return value === null ? `${name} : ${missing}.` : `${name} ${value} sur 5 : ${levels[value - 1]}.`;
  });
  return {
    code: FFRANDO.flatMap(({ letter }, i) => (values[i] === null ? [] : [`${letter}${values[i]}`])).join(" "),
    meaning: parts.join(" ") + (FFRANDO_RISK[values[2] ?? 0] ?? ""),
    gauges: FFRANDO.map(({ name, missing }, i) => {
      const at = values[i];
      return { at, of: 5, label: at === null ? `${name} : ${missing}` : `${name} ${at} sur 5` };
    }),
  };
}

export const SCALES: Scale[] = [
  {
    id: "cas-rando",
    activities: ["randonnee"],
    label: "CAS, randonnée (T1 à T6)",
    name: "Échelle CAS pour la cotation des randonnées",
    publisher: CAS,
    dated: "édition du 8 août 2023",
    checkedOn: CHECKED_ON,
    url: `${SAC_FILES}/Alpinmerkbl%C3%A4tter/20230808_CAS_echelle_cotation_randonnee_final.pdf`,
    summary: "Terrain, passages exposés et orientation d’une randonnée, de T1 à T6.",
    limits: "Cotée par conditions favorables : beau temps, bonne visibilité, terrain sec, torrents à leur niveau normal, sans neige.",
    writing: "T1 à T6, avec – ou + (par exemple T3+).",
    degrees: CAS_HIKING,
    read: listed(CAS_HIKING, () => "+-"),
  },
  {
    id: "ffrando",
    activities: ["randonnee"],
    label: "FFRandonnée (effort, technicité, risque)",
    name: "Guide pratique de cotation des randonnées pédestres",
    publisher: "Fédération française de la randonnée pédestre",
    dated: "guide non daté, proposé sur une page publiée le 3 février 2025",
    checkedOn: CHECKED_ON,
    url: "https://www.ffrandonnee.fr/Media/Default/Documents/randonner/Guide-cotation-ffrandonnee-2020.pdf",
    summary: "Trois notes séparées de 1 à 5 : effort physique (calculé sur la trace par l’indice IBP), technicité (taille des obstacles) et risque en cas de chute ou de glissade.",
    limits: "Valable pour des adultes, hors neige, sur terrain sec et par météo clémente. AlpiSafe ne calcule pas l’indice d’effort.",
    writing: "E, T et R suivis de 1 à 5 (par exemple E4 T2 R3) : écriture d’AlpiSafe pour les trois pictogrammes du guide.",
    degrees: FFRANDO.map(({ name, levels }) => ({ code: name, meaning: levels.map((level, i) => `${i + 1} ${level}`).join(", ") + "." })),
    read: readFFRando,
  },
  {
    id: "cas-montagne",
    activities: ["alpinisme"],
    label: "CAS, haute montagne (F à EX)",
    name: "Échelle CAS pour la montagne et la haute montagne",
    publisher: CAS,
    dated: "modifiée le 5 septembre 2012",
    checkedOn: CHECKED_ON,
    url: `${SAC_FILES}/Schwierigkeitsskala/Cotations-CAS-haute-montagne.pdf`,
    summary: "Difficulté d’ensemble d’une course : le plus haut des critères principaux (rocher, névé et glacier) l’emporte.",
    limits: "Orientation, assurage difficile, rocher peu solide ou retraite problématique peuvent relever le degré. Les passages d’escalade se notent à part, en échelle UIAA.",
    writing: "F, PD, AD, D, TD, ED, EX ; – ou + à partir de PD.",
    degrees: CAS_ALPINE,
    read: listed(CAS_ALPINE, (code) => (code === "F" ? "" : "+-"), { ABO: "EX" }),
  },
  {
    id: "cas-ski",
    activities: ["ski"],
    label: "CAS, courses à ski (F à EX)",
    name: "Échelle CAS pour courses à ski",
    publisher: CAS,
    dated: "modifiée le 5 septembre 2012",
    checkedOn: CHECKED_ON,
    url: `${SAC_FILES}/Schwierigkeitsskala/echelle-pour-courses-a-ski.pdf`,
    summary: "Partie de la course faite à ski : pente, exposition, forme du terrain et passages étroits ; le critère le plus élevé l’emporte.",
    limits: "Suppose de bonnes conditions de neige, de météo et de visibilité. Ce n’est pas le danger d’avalanche : lis le bulletin. Escalade et passages à pied sont notés à part.",
    writing: "F (ou F+), PD à ED avec – ou +, EX.",
    degrees: CAS_SKI,
    read: listed(CAS_SKI, (code) => (code === "F" ? "+" : code === "EX" ? "" : "+-")),
  },
  {
    id: "ffme-falaise",
    activities: ["escalade"],
    label: "FFME, voies en falaise (3 à 9)",
    ...FFME_NORM,
    summary: "Difficulté d’une voie en escalade libre : un chiffre de 3 à 9, précisé par a, b, c et parfois +.",
    limits: "Un indice de difficulté seulement : l’équipement en place et le type de site (sportif ou terrain d’aventure) se lisent dans le topo.",
    writing: "3 à 9, avec a, b ou c et parfois + (par exemple 6c+).",
    degrees: [],
    read: patterned(/^[3-9][abc]?\+?$/, (grade) => grade.toLowerCase(), (code) => gauge(digit(code) - 2, 7), "Voie en escalade libre ; la norme ne décrit pas chaque degré."),
  },
  {
    id: "ffme-bloc",
    activities: ["escalade"],
    label: "FFME, bloc (1b à 8c)",
    ...FFME_NORM,
    summary: "Difficulté d’un bloc, avec le même système que les voies, de 1b à 8c.",
    limits: "Un indice de difficulté seulement : il ne dit rien de la réception ni de l’état du rocher.",
    writing: "1b à 8c (par exemple 6a+).",
    degrees: [],
    read: patterned(/^(1[bc]\+?|[2-7][abc]\+?|8[ab]\+?|8c)$/, (grade) => grade.toLowerCase(), (code) => gauge(digit(code), 8), "Bloc ; la norme ne décrit pas chaque degré."),
  },
  {
    id: "ffme-artif",
    activities: ["escalade"],
    label: "FFME, escalade artificielle (A0 à A5)",
    ...FFME_NORM,
    summary: "Escalade artificielle, de A0 à A5, selon la difficulté à placer de bonnes protections.",
    limits: "Elle ne cote pas les passages en escalade libre de la même voie.",
    writing: "A0 à A5, avec – ou +.",
    degrees: [],
    read: patterned(/^A[0-5][+-]?$/, (grade) => grade.toUpperCase(), (code) => gauge(digit(code) + 1, 6), "Escalade artificielle : le degré monte avec la difficulté à bien se protéger."),
  },
  {
    id: "ffme-global",
    activities: ["alpinisme", "escalade"],
    label: "FFME, cotation globale (F à ABO)",
    ...FFME_NORM,
    summary: "Cotation d’ensemble employée en terrain d’aventure et en haute montagne.",
    limits: "La norme donne les noms des degrés, pas leurs critères : lis la description de ta source.",
    writing: "F, PD, AD, D, TD, ED, ABO, avec – ou +.",
    degrees: FFME_GLOBAL,
    read: listed(FFME_GLOBAL, () => "+-"),
  },
  {
    id: "cas-ferrata",
    activities: ["via-ferrata"],
    label: "CAS, via ferrata dite Hüsler (K1 à K6)",
    name: "Cotation des via ferrata (cotation Hüsler)",
    publisher: CAS,
    dated: "juin 2015",
    checkedOn: CHECKED_ON,
    url: `${SAC_FILES}/Schwierigkeitsskala/Cotation-des-via-ferrata.pdf`,
    summary: "Terrain, équipement et exigences physiques d’une via ferrata, de K1 à K6.",
    limits: "D’autres échelles existent selon les régions : vérifie celle qu’emploie ta source. L’état des câbles n’est pas coté.",
    writing: "K1 à K6.",
    degrees: CAS_FERRATA,
    read: listed(CAS_FERRATA, () => ""),
  },
];

/** Les référentiels d'une activité, dans l'ordre où on les propose. */
export const scalesFor = (activity: ActivityId | ""): Scale[] => SCALES.filter((scale) => activity !== "" && scale.activities.includes(activity));

export const findScale = (id: string): Scale | undefined => SCALES.find((scale) => scale.id === id);

export const readGrade = (id: ScaleId, grade: string): Reading | null => findScale(id)?.read(grade) ?? null;
