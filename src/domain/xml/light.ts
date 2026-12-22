/**
 * Lecteur XML minimal pour les fichiers que l'application lit elle-même (GPX, bulletin d'avalanche) :
 * éléments, attributs, texte, CDATA, commentaires. Il remplace une bibliothèque générale d'environ 30 Ko
 * compressés, chargée avec la carte alors que ces deux lectures n'en utilisent qu'une toute petite partie.
 * Pas de DTD ni d'entités déclarées (les appelants les refusent avant), pas de récursion : la profondeur
 * ne peut pas faire tomber la pile. Un document mal formé lève `XmlError`.
 *
 * Forme rendue, la même que celle des lecteurs « XML vers objet » usuels : un élément sans attribut ni
 * enfant donne son texte (chaîne vide s'il n'en a pas) ; sinon un objet dont les attributs portent le
 * préfixe demandé, les enfants leur nom, et le texte la clé `#text`.
 */
export class XmlError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "XmlError";
  }
}

export type XmlOptions = {
  /** Préfixe des clés d'attributs dans l'objet rendu (« @ » pour le GPX, vide pour le bulletin). */
  attributePrefix: string;
  /** Retire les préfixes d'espace de noms des éléments et des attributs (`ns:ele` devient `ele`). */
  stripNamespaces?: boolean;
  /** Éléments toujours rendus en liste, même s'ils n'apparaissent qu'une fois. */
  alwaysList?: ReadonlySet<string>;
};

type Tree = Record<string, unknown>;
type Open = { raw: string; key: string; attributes: Tree; children: Tree; text: string; hasChildren: boolean; hasAttributes: boolean };

const ENTITIES: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: "\u00a0" };

function decode(value: string): string {
  if (!value.includes("&")) return value;
  return value.replace(/&(#x[0-9a-fA-F]+|#[0-9]+|[a-zA-Z]+);/g, (whole, name: string) => {
    if (name[0] === "#") {
      const code = name[1] === "x" ? Number.parseInt(name.slice(2), 16) : Number.parseInt(name.slice(1), 10);
      return code > 0 && code <= 0x10ffff && !(code >= 0xd800 && code <= 0xdfff) ? String.fromCodePoint(code) : whole;
    }
    return ENTITIES[name] ?? whole;
  });
}

/** Imbrication maximale : les vrais fichiers (GPX, bulletin) en ont 6 à 8 ; au-delà, la pile grossirait pour rien. */
const MAX_DEPTH = 100;
const NAME = String.raw`[A-Za-z_:][\w.:-]*`;
const OPENING = new RegExp(String.raw`<(${NAME})((?:\s+${NAME}\s*=\s*(?:"[^"<]*"|'[^'<]*'))*)\s*(/?)>`, "y");
const CLOSING = new RegExp(String.raw`</(${NAME})\s*>`, "y");
const ATTRIBUTE = new RegExp(String.raw`(${NAME})\s*=\s*(?:"([^"<]*)"|'([^'<]*)')`, "g");

const local = (name: string) => name.slice(name.indexOf(":") + 1);

function finish(open: Open): unknown {
  const text = open.text.trim();
  if (!open.hasAttributes && !open.hasChildren) return text;
  // Un attribut et un enfant de même nom : l'attribut reste, comme dans l'ancien lecteur (jamais l'inverse,
  // sinon un fichier pourrait faire passer un enfant pour un attribut).
  const node: Tree = Object.assign(Object.create(null) as Tree, open.children, open.attributes);
  if (text) node["#text"] = text;
  return node;
}

function add(into: Tree, key: string, value: unknown, forceList: boolean) {
  if (!(key in into)) into[key] = forceList ? [value] : value;
  else if (Array.isArray(into[key])) (into[key] as unknown[]).push(value);
  else into[key] = [into[key], value];
}

export function readXml(source: string, options: XmlOptions): Tree {
  const nameOf = (raw: string) => (options.stripNamespaces ? local(raw) : raw);
  const fresh = (): Tree => Object.create(null) as Tree;
  const stack: Open[] = [];
  const document = fresh();
  let rootSeen = false;
  let at = 0;

  /** Range un élément terminé chez son parent (ou à la racine du document). */
  const attach = (done: Open) => {
    const parent = stack.length ? stack[stack.length - 1] : null;
    if (parent) parent.hasChildren = true;
    add(parent ? parent.children : document, done.key, finish(done), options.alwaysList?.has(done.key) ?? false);
  };

  while (at < source.length) {
    const lt = source.indexOf("<", at);
    const chunk = source.slice(at, lt === -1 ? source.length : lt);
    if (chunk) {
      if (stack.length === 0) {
        if (chunk.trim()) throw new XmlError("texte hors de l'élément racine");
      } else stack[stack.length - 1].text += decode(chunk);
    }
    if (lt === -1) break;

    if (source.startsWith("<!--", lt)) {
      const end = source.indexOf("-->", lt + 4);
      if (end === -1) throw new XmlError("commentaire non fermé");
      at = end + 3;
    } else if (source.startsWith("<![CDATA[", lt)) {
      const end = source.indexOf("]]>", lt + 9);
      if (end === -1 || stack.length === 0) throw new XmlError("CDATA mal placé");
      stack[stack.length - 1].text += source.slice(lt + 9, end);
      at = end + 3;
    } else if (source.startsWith("<?", lt)) {
      const end = source.indexOf("?>", lt + 2);
      if (end === -1) throw new XmlError("instruction non fermée");
      at = end + 2;
    } else {
      if (source.startsWith("</", lt)) {
        CLOSING.lastIndex = lt;
        const tag = CLOSING.exec(source);
        const open = stack.pop();
        if (!tag || !open || open.raw !== tag[1]) throw new XmlError("balise fermante inattendue");
        at = CLOSING.lastIndex;
        attach(open);
        continue;
      }
      OPENING.lastIndex = lt;
      const tag = OPENING.exec(source);
      if (!tag) throw new XmlError("balise mal formée");
      at = OPENING.lastIndex;
      const [, raw, attributeSource, selfClosing] = tag;
      if (stack.length === 0) {
        if (rootSeen) throw new XmlError("plusieurs éléments racine");
        rootSeen = true;
      } else if (stack.length >= MAX_DEPTH && !selfClosing) throw new XmlError("éléments trop imbriqués");
      const open: Open = { raw, key: nameOf(raw), attributes: fresh(), children: fresh(), text: "", hasChildren: false, hasAttributes: false };
      const seen = new Set<string>();
      for (const [, name, double, single] of attributeSource.matchAll(ATTRIBUTE)) {
        if (seen.has(name)) throw new XmlError("attribut répété");
        seen.add(name);
        if (name === "xmlns" || name.startsWith("xmlns:")) continue;
        open.attributes[`${options.attributePrefix}${nameOf(name)}`] = decode(double ?? single ?? "");
        open.hasAttributes = true;
      }
      if (selfClosing) attach(open);
      else stack.push(open);
    }
  }
  if (stack.length > 0) throw new XmlError("élément non fermé");
  if (!rootSeen) throw new XmlError("aucun élément racine");
  return document;
}
