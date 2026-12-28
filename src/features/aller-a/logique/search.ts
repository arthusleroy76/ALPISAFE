import { GROUPS, type Destination, type GroupId } from "./destinations";

export type Group = { id: GroupId; items: Destination[] };

/** En dessous, un morceau de mot se retrouve presque partout : seul le début d'un mot compte. */
const INSIDE_MIN = 3;

/** Sans accents ni casse, les mots séparés par une seule espace. */
export const fold = (text: string) => text.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().replaceAll("œ", "oe").replaceAll("æ", "ae").replace(/[^\p{L}\p{N}]+/gu, " ").trim();

const startsWord = (text: string, token: string) => ` ${text}`.includes(` ${token}`);
const inside = (text: string, token: string) => token.length >= INSIDE_MIN && text.includes(token);

/** Le titre passe avant les mots associés, et un début de mot avant un morceau de mot. */
function score(token: string, title: string, words: string): number {
  if (startsWord(title, token)) return 4;
  if (startsWord(words, token)) return 3;
  if (inside(title, token)) return 2;
  return inside(words, token) ? 1 : 0;
}

/** Les destinations qui répondent à tous les mots tapés, groupe par groupe. Sans texte, les principales. */
export function search(list: Destination[], query: string): Group[] {
  const tokens = fold(query).split(" ").filter(Boolean);
  const found = list.flatMap((item) => {
    if (!tokens.length) return item.main ? [{ item, total: 0 }] : [];
    const title = fold(item.title);
    const words = fold(item.words.join(" "));
    const scores = tokens.map((token) => score(token, title, words));
    return scores.every(Boolean) ? [{ item, total: scores.reduce((sum, value) => sum + value, 0) }] : [];
  });
  // `sort` est stable : à égalité, l'ordre de la liste est gardé.
  found.sort((a, b) => b.total - a.total);
  return GROUPS.map((id) => ({ id, items: found.filter(({ item }) => item.group === id).map(({ item }) => item) })).filter((group) => group.items.length);
}
