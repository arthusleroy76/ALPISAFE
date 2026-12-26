import { mkdirSync, mkdtempSync, readdirSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { readMoved, readPrevious, replaceFolder } from "../../../../scripts/lib/catalogue-files";

const folder = () => join(mkdtempSync(join(tmpdir(), "refuges-")), "refuges");
const index = (cells: Record<string, number>) => JSON.stringify({ cells });
const cellFile = (id: string) => JSON.stringify({ structures: [{ id }] });

describe("fichiers du catalogue", () => {
  it("remplace le dossier entier, sans laisser de dossier de travail", () => {
    const out = folder();
    replaceFolder(out, { "index.json": index({ A: 1 }), "N45E006.json": cellFile("un") });
    replaceFolder(out, { "index.json": index({}) });
    expect(readdirSync(out)).toEqual(["index.json"]);
    expect(readdirSync(join(out, ".."))).toEqual(["refuges"]);
  });

  it("un arrêt pendant l'écriture laisse l'ancien catalogue", () => {
    const out = folder();
    replaceFolder(out, { "index.json": index({ N45E006: 1 }), "N45E006.json": cellFile("un") });
    expect(() => replaceFolder(out, { "index.json": index({}), "absent/N45E007.json": "x" })).toThrow();
    expect(readPrevious(out)).toEqual([{ id: "un" }]);
  });

  it("un arrêt entre les deux renommages : l'ancien catalogue est repris", () => {
    const out = folder();
    replaceFolder(out, { "index.json": index({ N45E006: 1 }), "N45E006.json": cellFile("un") });
    renameSync(out, `${out}.ancien`);
    expect(readPrevious(out)).toEqual([{ id: "un" }]);
    expect(readFileSync(join(out, "N45E006.json"), "utf8")).toBe(cellFile("un"));
  });

  it("premier import : aucun dossier, aucune structure", () => {
    expect(readPrevious(folder())).toEqual([]);
  });

  it("une case annoncée par l'index mais absente arrête l'import", () => {
    const out = folder();
    replaceFolder(out, { "index.json": index({ N45E006: 1, N45E007: 0 }) });
    expect(() => readPrevious(out)).toThrow(/N45E006\.json/);
  });

  it("des cases sans index arrêtent l'import", () => {
    const out = folder();
    mkdirSync(out);
    writeFileSync(join(out, "N45E006.json"), cellFile("un"));
    expect(() => readPrevious(out)).toThrow(/index\.json/);
  });

  it("les anciennes adresses viennent de l'index précédent ; mal formées, elles arrêtent l'import", () => {
    const out = folder();
    expect(readMoved(out)).toEqual({});
    replaceFolder(out, { "index.json": index({}) });
    expect(readMoved(out)).toEqual({});
    replaceFolder(out, { "index.json": JSON.stringify({ cells: {}, moved: { a: "b" } }) });
    expect(readMoved(out)).toEqual({ a: "b" });
    replaceFolder(out, { "index.json": JSON.stringify({ cells: {}, moved: { a: 1 } }) });
    expect(() => readMoved(out)).toThrow(/moved/);
  });

  it("points.json est écrit avec le reste, et n'est pas relu comme une case", () => {
    const out = folder();
    replaceFolder(out, { "index.json": index({ N45E006: 1 }), "N45E006.json": cellFile("un"), "points.json": "{}" });
    expect(readdirSync(out).sort()).toEqual(["N45E006.json", "index.json", "points.json"]);
    expect(readPrevious(out)).toEqual([{ id: "un" }]);
  });
});
