import { describe, expect, it } from "vitest";
import { COPY_MAX_BYTES, readCopy, writeCopy } from "@/features/carnet/logique/copie";
import { sameContent } from "@/features/preparation-sorties/logique/sortie/merge";
import { alreadyKept } from "@/features/preparation-sorties/logique/sortie/record";
import type { SavedOuting } from "@/features/preparation-sorties/logique/sortie/saved";
import { frCarnet } from "@/shared/i18n/fr-carnet";
import { sortie } from "./sorties";

const outings = [sortie("a", { date: "2027-02-01", status: "faite", done: { on: "2027-02-01", note: "Note" } }), sortie("b")];

describe("copie des sorties", () => {
  it("s'écrit avec la date du jour dans le nom et se relit à l'identique", () => {
    const copy = writeCopy(outings, new Date(2027, 2, 5, 9, 0));
    expect(copy.name).toBe("alpisafe-sorties-2027-03-05.json");
    expect(JSON.parse(copy.text)).toMatchObject({ app: "alpisafe", format: 1 });
    expect(readCopy(copy.text)).toEqual({ status: "ok", outings, unreadable: 0 });
  });
  it("compte les sorties abîmées et les identifiants en double sans les garder", () => {
    const text = JSON.stringify({ app: "alpisafe", format: 1, outings: [outings[0], { id: "x" }, null, outings[0]] });
    expect(readCopy(text)).toEqual({ status: "ok", outings: [outings[0]], unreadable: 2 });
  });
  it("refuse un fichier abîmé, d'un autre genre ou trop gros", () => {
    expect(readCopy("{ pas du json")).toEqual({ status: "abime" });
    for (const other of ["null", "[]", '{"outings":[]}', '{"app":"alpisafe","format":2,"outings":[]}', '{"app":"alpisafe","format":1}']) {
      expect(readCopy(other), other).toEqual({ status: "autre" });
    }
    expect(readCopy("{}", COPY_MAX_BYTES + 1)).toEqual({ status: "trop-gros" });
    expect(COPY_MAX_BYTES).toBe(100 * 1024 * 1024);
  });
  it("remplace une heure d'enregistrement illisible par celle du fichier, sinon par maintenant", () => {
    const broken = { ...outings[1], savedAt: "hier soir" };
    const now = new Date("2027-04-01T08:00:00.000Z");
    const read = (madeAt: unknown) => readCopy(JSON.stringify({ app: "alpisafe", format: 1, madeAt, outings: [broken] }), 100, now);
    expect(read("2027-03-05T09:00:00.000Z")).toMatchObject({ outings: [{ savedAt: "2027-03-05T09:00:00.000Z" }], unreadable: 0 });
    for (const bad of [undefined, "", "n'importe", 4]) expect(read(bad)).toMatchObject({ outings: [{ savedAt: "2027-04-01T08:00:00.000Z" }] });
  });
  it("dit quand la copie est trop grosse pour être reprise", () => {
    expect(writeCopy(outings, new Date()).tooBig).toBe(false);
    const { text } = writeCopy(outings, new Date(2027, 2, 5));
    const bytes = new TextEncoder().encode(text).length;
    expect(writeCopy(outings, new Date(2027, 2, 5), bytes).tooBig).toBe(false);
    expect(writeCopy(outings, new Date(2027, 2, 5), bytes - 1).tooBig).toBe(true);
  });
  it("tient pour identiques deux sorties qui ne diffèrent que par l'heure d'enregistrement", () => {
    expect(sameContent(outings[0], { ...outings[0], savedAt: "2030-01-01T00:00:00.000Z" })).toBe(true);
    expect(sameContent(outings[0], { ...outings[0], title: "autre" })).toBe(false);
  });
  it("ne tient pas pour différentes deux sorties enregistrées à des moments différents", () => {
    const at = (recordedAt: string) => ({ ...outings[1], recordedAt });
    expect(sameContent(at("2027-01-01T00:00:00.000Z"), at("2027-01-02T00:00:00.000Z"))).toBe(true);
    expect(sameContent(at("2027-01-01T00:00:00.000Z"), outings[1])).toBe(false);
  });
  it("tient pour déjà là un fichier sans marque dont le reste est identique à la version enregistrée", () => {
    const recorded = { ...outings[1], recordedAt: "2027-01-01T00:00:00.000Z" };
    expect(alreadyKept(recorded, outings[1])).toBe(true);
    expect(alreadyKept(recorded, { ...outings[1], title: "autre" })).toBe(false);
    const prep = { ...(recorded.prep ?? {}), step: "relire", visited: ["repli", "relire"] } as SavedOuting["prep"];
    // Ouvrir « Relire » pour enregistrer n'est pas une autre version.
    expect(alreadyKept({ ...recorded, prep }, outings[1])).toBe(true);
    // L'inverse reste une question : prendre le fichier marquerait la sortie comme enregistrée.
    expect(alreadyKept(outings[1], recorded)).toBe(false);
  });
});

describe("résultat d'une reprise", () => {
  const { result } = frCarnet.copy;
  it("ne dit que ce qui a eu lieu", () => {
    expect(result(7, 0, 0)).toBe("7 ajoutées.");
    expect(result(1, 6, 1)).toBe("1 ajoutée, 6 déjà là, 1 illisible.");
    expect(result(0, 0, 0)).toBe("Aucune sortie ajoutée.");
  });
});
