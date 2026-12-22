import { describe, expect, it } from "vitest";
import { readXml, XmlError } from "@/domain/xml/light";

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

  it("lit un document très profond sans faire tomber la pile", () => {
    const depth = 50_000;
    expect(() => readXml(`${"<a>".repeat(depth)}x${"</a>".repeat(depth)}`, { attributePrefix: "" })).not.toThrow();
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
  ])("refuse %s", (_label, xml) => {
    expect(() => readXml(xml, { attributePrefix: "" })).toThrow(XmlError);
  });
});
