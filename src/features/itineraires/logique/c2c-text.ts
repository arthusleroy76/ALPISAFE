/**
 * Textes des contributeurs de camptocamp : le balisage (titres, gras, liens internes, images, HTML) est retiré,
 * jamais interprété. Le texte reste celui de la source, sous CC BY-SA.
 */
export function plainText(value: unknown): string {
  if (typeof value !== "string") return "";
  return value
    .replace(/\r\n?/g, "\n")
    .replace(/\[img=[^\]]*\/\]|\[img[^\]]*\][\s\S]*?\[\/img\]/gi, "")
    .replace(/\[\[[^\]|]*\|([^\]]*)\]\]/g, "$1")
    .replace(/\[\[[^\]]*\]\]/g, "")
    .replace(/\[([^\]]+)\]\((https?:\/\/[^)\s]+)\)/g, "$1 ($2)")
    .replace(/\[\/?[a-z][a-z0-9]*(?:=[^[\]]*)?\]/gi, "")
    .replace(/<\/?[a-z][a-z0-9]*(?:\s[^<>]*)?\/?>/gi, "")
    .replace(/^#{1,6}[ \t]*/gm, "")
    .replace(/\*\*/g, "")
    .trim();
}
