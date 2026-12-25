import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { readXml, XmlError } from "@/shared/validation/light";

const MAX_DEPTH = 100;
const gpx = { attributePrefix: "@", stripNamespaces: true, alwaysList: new Set(["wpt"]) };
const read = (xml: string, options = { attributePrefix: "" } as Parameters<typeof readXml>[1]) => JSON.parse(JSON.stringify(readXml(xml, options)));

describe("readXml", () => {
  it("rend le texte d'un élément simple, et une chaîne vide s'il est vide", () => {
    expect(read("<a><b>texte</b><c/><d></d></a>")).toEqual({ a: { b: "texte", c: "", d: "" } });
  });

  it("préfixe les attributs et range le texte d'un élément mixte sous #text", () => {
    expect(read(`<a x="1" y='2'>dedans<b/></a>`, { attributePrefix: "@" })).toEqual({ a: { "@x": "1", "@y": "2", "#text": "dedans", b: "" } });
  });

  it("met en liste un élément répété, et toujours ceux demandés", () => {
    expect(read("<a><b>1</b><b>2</b><b>3</b></a>")).toEqual({ a: { b: ["1", "2", "3"] } });
    expect(read(`<a><wpt lat="1"/></a>`, gpx)).toEqual({ a: { wpt: [{ "@lat": "1" }] } });
  });

  it("décode les entités usuelles et les références numériques, y compris dans les attributs", () => {
    expect(read(`<a t="&lt;x&gt; &#39;&#x27;">&amp; &quot;q&quot; &apos;</a>`, { attributePrefix: "@" })).toEqual({ a: { "@t": "<x> ''", "#text": `& "q" '` } });
    expect(read("<a>&inconnue; &#0; &#xD800;</a>")).toEqual({ a: "&inconnue; &#0; &#xD800;" });
  });

  it("garde le contenu d'un CDATA tel quel et ignore commentaires et instructions", () => {
    expect(read(`<?xml version="1.0"?><!-- note --><a><![CDATA[<z> & &amp;]]><!-- autre --></a>`)).toEqual({ a: "<z> & &amp;" });
  });

  it("retire les préfixes d'espace de noms et les déclarations xmlns quand on le demande", () => {
    const xml = `<gpx xmlns="u" xmlns:n="v"><n:ext n:k="1">t</n:ext></gpx>`;
    expect(read(xml, gpx)).toEqual({ gpx: { ext: { "@k": "1", "#text": "t" } } });
  });

  it("ne laisse pas un nom d'élément piégé toucher aux prototypes", () => {
    const tree = readXml(`<a><__proto__><polluted>1</polluted></__proto__></a>`, { attributePrefix: "" });
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
    expect(Object.getPrototypeOf(tree)).toBeNull();
  });

  it("refuse un document trop profond avant d'avoir rempli la mémoire, et lit les profondeurs réelles", () => {
    const nest = (depth: number) => `${"<a>".repeat(depth)}x${"</a>".repeat(depth)}`;
    expect(() => readXml(nest(MAX_DEPTH), { attributePrefix: "" })).not.toThrow();
    expect(() => readXml(nest(MAX_DEPTH + 1), { attributePrefix: "" })).toThrow(XmlError);
    expect(() => readXml(nest(3_000_000), { attributePrefix: "" })).toThrow(XmlError);
  });

  it("ne laisse pas __proto__ ni constructor, en élément ou en attribut, toucher aux objets ordinaires", () => {
    for (const prefix of ["", "@"]) {
      const tree = read(`<a __proto__="1" constructor="2" prototype="3"><__proto__>x</__proto__><constructor><b/></constructor></a>`, { attributePrefix: prefix });
      expect(tree.a).toBeTypeOf("object");
      expect(({} as Record<string, unknown>).x).toBeUndefined();
      expect(Object.getPrototypeOf({})).toBe(Object.prototype);
      expect(Object.keys({})).toEqual([]);
    }
    const tree = readXml(`<a __proto__="1"><__proto__>x</__proto__></a>`, { attributePrefix: "" });
    expect(Object.getPrototypeOf((tree as Record<string, unknown>).a)).toBeNull();
  });

  it("ne décode pas deux fois, et ne lit que les références numériques valides", () => {
    expect(read("<a>&amp;lt; &amp;#65;</a>")).toEqual({ a: "&lt; &#65;" });
    expect(read("<a>&#65; &#x41; &#X41;</a>")).toEqual({ a: "A A &#X41;" });
  });

  it("accepte un « > » dans un attribut, et des guillemets de l'autre sorte dans sa valeur", () => {
    expect(read(`<a x=">" y='"' z="'"/>`, { attributePrefix: "@" })).toEqual({ a: { "@x": ">", "@y": '"', "@z": "'" } });
  });

  it("garde l'ordre du texte mixte, sans ses enfants", () => {
    expect(read("<a>x<b/>y</a>")).toEqual({ a: { b: "", "#text": "xy" } });
  });

  it("garde l'attribut quand un enfant porte le même nom, comme le lecteur d'avant", () => {
    expect(read(`<a x="1"><x>2</x></a>`)).toEqual({ a: { x: "1" } });
    expect(read(`<a x="1"><x>2</x><x>3</x></a>`)).toEqual({ a: { x: "1" } });
    expect(read(`<a><x>2</x></a>`)).toEqual({ a: { x: "2" } });
  });

  it("ne prend jamais un attribut pour le texte de l'élément", () => {
    expect(() => readXml(`<DATEVALIDITE #text="2099-01-01T00:00:00Z"/>`, { attributePrefix: "" })).toThrow(XmlError);
  });

  it.each([
    ["du texte seul", "pas du xml"],
    ["une balise fermante qui ne correspond pas", "<a><b></a></b>"],
    ["une balise jamais fermée", "<a><b></b>"],
    ["une balise fermante sans ouverture", "</a>"],
    ["deux éléments racine", "<a/><b/>"],
    ["du texte après la racine", "<a/>texte"],
    ["du texte avant la racine", "texte<a/>"],
    ["un attribut sans guillemets", "<a x=1/>"],
    ["un attribut répété", `<a x="1" x="2"/>`],
    ["un « < » dans un attribut", `<a x="<"/>`],
    ["un commentaire non fermé", "<a><!-- x </a>"],
    ["un CDATA non fermé", "<a><![CDATA[x</a>"],
    ["une déclaration de type de document", `<!DOCTYPE a [<!ENTITY e "x">]><a/>`],
    ["un document vide", ""],
    ["un nom d'élément qui commence par un chiffre", "<1a/>"],
    ["un nom d'attribut réservé", `<a #text="1"/>`],
    ["un attribut sur une balise fermante", `<a></a x="1">`],
    ["des préfixes d'espace de noms différents", "<a:b></c:b>"],
    ["un élément avec un guillemet dans son nom", `<a"b/>`],
  ])("refuse %s", (_label, xml) => {
    expect(() => readXml(xml, { attributePrefix: "" })).toThrow(XmlError);
  });
});

describe("lecture des fichiers réels", () => {
  const expected = JSON.parse(readFileSync("tests/fixtures/xml-arbres-attendus.json", "utf8")) as Record<string, { kind: "gpx" | "bra"; tree: unknown }>;
  const REPEATED = new Set(["trk", "trkseg", "trkpt", "rte", "rtept", "wpt", "grade", "link"]);

  it.each(Object.entries(expected))("%s donne le même arbre que l'ancien lecteur général", (name, { kind, tree }) => {
    const text = readFileSync(`tests/fixtures/${name}`, "utf8").replace(/^\uFEFF/, "").trim();
    const mine = kind === "gpx" ? readXml(text, { attributePrefix: "@", stripNamespaces: true, alwaysList: REPEATED }) : readXml(text, { attributePrefix: "" });
    const withoutDeclarations = (value: unknown): unknown => Array.isArray(value) ? value.map(withoutDeclarations)
      : value && typeof value === "object" ? Object.fromEntries(Object.entries(value).filter(([key]) => !key.startsWith("?")).map(([key, item]) => [key, withoutDeclarations(item)])) : value;
    expect(withoutDeclarations(JSON.parse(JSON.stringify(mine)))).toEqual(tree);
  });
});
