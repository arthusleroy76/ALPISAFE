import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import ts from "typescript";
import { describe, expect, it } from "vitest";

/** Onglets retirés du menu : aucun texte affiché ne doit plus y envoyer. */
const GONE = /onglet\s+(d[’'])?(Explorer|Préparer|Trace|Couches|Lieux)/i;

const sources = (dir: string): string[] =>
  readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) return sources(path);
    return /(?<!\.test)\.tsx?$/.test(entry.name) ? [path] : [];
  });

/** Chaînes et textes JSX d'un fichier : l'arbre syntaxique laisse les commentaires de côté. */
function texts(path: string): string[] {
  const found: string[] = [];
  const visit = (node: ts.Node) => {
    if (ts.isStringLiteralLike(node) || ts.isTemplateHead(node) || ts.isTemplateMiddle(node) || ts.isTemplateTail(node) || ts.isJsxText(node)) {
      found.push(node.text.replace(/\s+/g, " ").trim());
    }
    ts.forEachChild(node, visit);
  };
  visit(ts.createSourceFile(path, readFileSync(path, "utf8"), ts.ScriptTarget.Latest, true));
  return found;
}

describe("onglets disparus", () => {
  it("aucun texte de src/ ne cite un onglet absent", () => {
    const cited = sources("src").flatMap((path) => texts(path).filter((text) => GONE.test(text)).map((text) => `${path} : ${text}`));
    expect(cited).toEqual([]);
  });
});
