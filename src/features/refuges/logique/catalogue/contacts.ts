/**
 * Téléphone et e-mail d'un refuge, jamais ceux d'une personne : liste blanche des numéros fixes par pays, et adresse
 * au nom d'une fonction ou du lieu. Le reste est retenu. Plages : voir
 * `docs/superpowers/specs/2027-01-02-refuges-contacts-design.md`.
 */

/** Indicatif, puis la forme du numéro sans lui. Le 09 français est gardé ; l'Italie garde son 0. */
const FIXED_LINES: [string, RegExp][] = [
  ["33", /^[1-59]\d{8}$/],
  // Un mobile italien commence par 3 et a 9 ou 10 chiffres : avec un 0 en trop, 10 ou 11. « 03 » s'arrête donc à 9,
  // quitte à retenir les numéros fixes de dix chiffres de cette zone.
  ["39", /^(?!0878)0(?:[12456789]\d{4,9}|3\d{4,7})$/],
  ["41", /^(?:2[12467]|3[1-4]|4[134]|5[256]|6[12]|[789]1)\d{7}$/],
  ["423", /^(?:2(?:01|1[27]|2[024]|3\d|6[02-578]|9[06])|3(?:[24]0|33|7[0135-7]|8[048]|9[0269]))\d{4}$/],
  // En 6, seuls les indicatifs de zone : 650 à 699 sont des mobiles, 662 est Salzbourg.
  ["43", /^(?=\d{7,12}$)(?:1|[234]|5(?!0[1-9]|17|[79])|6(?:13|2[1-47]|4[135-7]|5[468]|62)|7(?![28]0))\d+$/],
  ["49", /^(?!1|32|700|800|900)[2-9]\d{6,11}$/],
  ["386", /^(?:[1-357][2-8]|4[24-8])\d{6}$/],
  ["34", /^(?:8[1-8]|9[1-8])\d{7}$/],
  ["376", /^[78]\d{5}$/],
];

export type Read = { kept: string[]; held: string[] };

const sorted = (items: string[], read: (item: string) => string | null): Read => {
  const result: Read = { kept: [], held: [] };
  for (const item of items.map((part) => part.trim()).filter(Boolean)) {
    const value = read(item);
    if (value) result.kept.push(value);
    else result.held.push(item);
  }
  return { ...result, kept: [...new Set(result.kept)] };
};

const digitsIn = (value: string) => value.replace(/\D/g, "").length;

/** « / » sépare deux numéros entiers ; après un indicatif de zone, ce n'est qu'une ponctuation. */
function split(value: string): string[] {
  return value.split(/[;,]/).flatMap((part) => {
    const pieces = part.split("/");
    return pieces.every((piece) => digitsIn(piece) >= 8) ? pieces : [part];
  });
}

/** « +33492235024 », ou `null` : sans indicatif connu, pas fixe, ou autre chose qu'un numéro. */
function phoneOf(written: string): string | null {
  // « 8123 / 8124 » : un numéro entier suivi d'une autre fin, qui n'est pas à recoller.
  const [first, ...rest] = written.split("/");
  if (rest.length && digitsIn(first) >= 8) return null;
  // « 0000 - 0001 », « 00000-01 » : de même après un tiret, dans un numéro écrit avec des espaces.
  const dash = written.lastIndexOf("-");
  if (/\s/.test(written) && dash > 0 && digitsIn(written.slice(0, dash)) >= 8) return null;
  const compact = written.replace(/^\s*tel:/i, "").replace(/^\s*\(?\s*00/, "+");
  if (!/^[\s(]*\+[\d\s().\-/]+$/.test(compact)) return null;
  const italian = /^\D*39/.test(compact);
  const digits = compact.replace(/\(\s*0\s*\)/, italian ? "0" : "").replace(/\D/g, "");
  for (const [code, shape] of FIXED_LINES) {
    if (!digits.startsWith(code)) continue;
    let national = digits.slice(code.length);
    if (!italian) national = national.replace(/^0/, "");
    return shape.test(national) ? `+${code}${national}` : null;
  }
  return null;
}

export const readPhones = (value: string): Read => sorted(split(value), phoneOf);

const ADDRESS = /^[\p{L}\p{N}._+-]+@[\p{L}\p{N}-]+(\.[\p{L}\p{N}-]+)+$/u;
/** Mots de fonction ou de lieu : une adresse faite d'eux, ou de mots du nom du refuge, n'est celle de personne. */
const ROLES = [
  "info", "infos", "contact", "kontakt", "refuge", "refugio", "refugi", "rifugio", "hutte", "huette", "huettenwirt",
  "huttenwirt", "cabane", "cabana", "capanna", "chamanna", "koca", "chalet", "gite", "schutzhaus", "reservation",
  "reservations", "reservierung", "reserva", "reservas", "prenota", "prenotazione", "prenotazioni", "booking", "buchung",
  "office", "bureau", "accueil",
];
const ARTICLES = [
  "de", "du", "des", "la", "le", "les", "del", "della", "delle", "dei", "di", "da", "el", "los", "las", "al", "am",
  "im", "der", "die", "das", "zur", "zum", "na", "pri",
];
// Quatre lettres au moins avant : « neuhaus » et « schutte » sont des noms de personnes.
const COMPOUND = /^.{4,}(hutte|huette|haus)$/;

const plain = (value: string) => value.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().replaceAll("ß", "ss");
const UMLAUTS: Record<string, string> = { ä: "ae", ö: "oe", ü: "ue" };
/** « Stüdl » s'écrit aussi « studl » et « stuedl ». */
const spellings = (word: string) => {
  const composed = word.normalize("NFC").toLowerCase();
  return [plain(composed), plain(composed.replace(/[äöü]/g, (letter) => UMLAUTS[letter]))];
};

/**
 * Le jeton est-il fait en entier de mots connus ? `null` : non. Sinon, vrai s'il porte un mot qui désigne le lieu,
 * un article ne suffisant pas.
 */
function covered(token: string, vocabulary: Map<string, boolean>): boolean | null {
  if (COMPOUND.test(token)) return true;
  const found: (boolean | null)[] = [false, ...Array<null>(token.length).fill(null)];
  for (let start = 0; start < token.length; start++) {
    const before = found[start];
    if (before === null) continue;
    for (const [word, names] of vocabulary) {
      if (token.startsWith(word, start)) found[start + word.length] = found[start + word.length] || before || names;
    }
  }
  return found[token.length];
}

function vocabularyOf(hutName: string): Map<string, boolean> {
  const vocabulary = new Map<string, boolean>(ROLES.map((word) => [word, true]));
  // Une lettre seule du nom (« l'Aigle ») laisserait passer une initiale.
  for (const word of hutName.split(/[^\p{L}\p{M}]+/u).flatMap(spellings)) {
    if (word.length > 1 && !vocabulary.has(word)) vocabulary.set(word, word.length >= 4);
  }
  for (const article of ARTICLES) vocabulary.set(article, false);
  return vocabulary;
}

export function readEmails(value: string, hutName: string): Read {
  const vocabulary = vocabularyOf(hutName);
  return sorted(value.split(/[;,/]/), (written) => {
    const address = written.replace(/^mailto:/i, "").toLowerCase();
    if (!ADDRESS.test(address)) return null;
    const tokens = plain(address.split("@")[0]).split(/[._+\-\d]+/).filter(Boolean);
    const read = tokens.map((token) => covered(token, vocabulary));
    return !read.includes(null) && read.includes(true) ? address : null;
  });
}

const GROUPS: Record<string, RegExp> = {
  "33": /^(\d)(\d\d)(\d\d)(\d\d)(\d\d)$/,
  "34": /^(\d{3})(\d{3})(\d{3})$/,
  "41": /^(\d\d)(\d{3})(\d\d)(\d\d)$/,
  "423": /^(\d{3})(\d\d)(\d\d)$/,
};

/** Groupes usuels du pays ; où la longueur de l'indicatif de zone varie, des groupes de trois. */
export function formatPhone(value: string): string {
  const code = FIXED_LINES.find(([known]) => value.startsWith(`+${known}`))?.[0];
  if (!code) return value;
  const national = value.slice(code.length + 1);
  const parts = GROUPS[code]?.exec(national)?.slice(1) ?? national.match(/\d{2,4}$|\d{3}(?=\d{2})/g) ?? [national];
  return [`+${code}`, ...parts].join(" ");
}
