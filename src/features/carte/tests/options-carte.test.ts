import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const css = (path: string) => readFileSync(new URL(path, import.meta.url), "utf8").replace(/\/\*[\s\S]*?\*\//g, "");
const options = css("../options-carte.css");
const preparer = css("../../preparation-sorties/preparer.css");

/** Classes, attributs et pseudo-classes, puis éléments : assez pour les sélecteurs sans identifiant comparés ici. */
function weight(selector: string) {
  const bare = selector.replace(/:has\(([^()]*)\)/g, " $1");
  const classes = bare.match(/\.[\w-]+|\[[^\]]*\]|:(?!:)[\w-]+/g)?.length ?? 0;
  const elements = bare.match(/(^|[\s>+~])[a-z][\w-]*/g)?.length ?? 0;
  return classes * 100 + elements;
}

/** Le sélecteur de la première règle qui vise cette cible et pose cette déclaration. */
function selector(sheet: string, target: string, declaration: string) {
  const rule = [...sheet.matchAll(/([^{}]+)\{([^{}]*)\}/g)].find(([, head, body]) => head.includes(target) && body.includes(declaration));
  if (!rule) throw new Error(`règle introuvable : ${target} { ${declaration} }`);
  return rule[1].trim();
}

describe("surcharges des règles de Préparer, quel que soit l'ordre des feuilles", () => {
  it("le bouton des pentes reste sous le zoom", () => {
    expect(weight(selector(options, "prep-slopes", "top: 9.8rem"))).toBeGreaterThan(weight(selector(preparer, "prep-slopes", "top: 6.6rem")));
  });
  it("la petite carte agrandie sort de son cadre collant", () => {
    expect(weight(selector(options, "prep-mini-slot", "position: static"))).toBeGreaterThan(weight(selector(preparer, "prep-mini-slot", "position: sticky")));
  });
});
