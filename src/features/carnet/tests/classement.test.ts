import { describe, expect, it } from "vitest";
import { arrange, countdown, datesOf } from "@/features/carnet/logique/classement";
import { sortie } from "./sorties";

const TODAY = "2027-03-27";
const ids = (list: { id: string }[]) => list.map((outing) => outing.id);
const period = (from: string, to: string) => {
  const base = sortie("periode");
  return { ...base, prep: { ...base.prep!, period: { from, to } } };
};

describe("dates d'une sortie", () => {
  it("va jusqu'au dernier jour, un seul si le nombre est vide ou illisible", () => {
    expect(datesOf(sortie("a", { date: "2027-03-27", days: "3" }))).toEqual({ first: "2027-03-27", last: "2027-03-29" });
    for (const days of ["", "abc", "0", "99"]) expect(datesOf(sortie("a", { date: "2027-03-27", days })).last).toBe("2027-03-27");
  });
  it("prend les bornes d'une période, et rien sans date ou avec une date illisible", () => {
    expect(datesOf(period("2027-04-01", "2027-04-10"))).toEqual({ first: "2027-04-01", last: "2027-04-10" });
    for (const date of ["", "2027-02-30", "demain"]) expect(datesOf(sortie("a", { date }))).toEqual({ first: "", last: "" });
  });
});

describe("classement du carnet", () => {
  it("met la prochaine à part et range les suivantes de la plus proche à la plus lointaine", () => {
    const found = arrange([sortie("juin", { date: "2027-06-01" }), sortie("aujourdhui", { date: TODAY }), sortie("avril", { date: "2027-04-02" })], TODAY);
    expect(found.next?.id).toBe("aujourdhui");
    expect(ids(found.upcoming)).toEqual(["avril", "juin"]);
    expect(found.past).toEqual([]);
  });
  it("garde en cours une sortie de plusieurs jours commencée, et dit passée celle finie hier", () => {
    const found = arrange([sortie("hier", { date: "2027-03-26" }), sortie("encours", { date: "2027-03-25", days: "3" }), sortie("vieille", { date: "2027-01-02" })], TODAY);
    expect(found.next?.id).toBe("encours");
    expect(ids(found.past)).toEqual(["hier", "vieille"]);
  });
  it("trie une période à son premier jour, puis à sa fin une fois commencée", () => {
    expect(arrange([sortie("date", { date: "2027-04-05" }), period("2027-04-01", "2027-04-10")], TODAY).next?.id).toBe("periode");
    const started = arrange([period("2027-03-01", "2027-05-31"), sortie("demain", { date: "2027-03-28" })], TODAY);
    expect([started.next?.id, ...ids(started.upcoming)]).toEqual(["demain", "periode"]);
  });
  it("met dans « Un jour » les sorties sans date, reportées comprises", () => {
    const found = arrange([sortie("sans"), sortie("reportee", { status: "reportee" }), sortie("illisible", { date: "n'importe" })], TODAY);
    expect(ids(found.someday)).toEqual(["sans", "reportee", "illisible"]);
    expect(found.next).toBeNull();
  });
  it("ne rend jamais faite une date passée toute seule, et classe les faites de la plus récente à la plus ancienne", () => {
    const found = arrange([
      sortie("vieille", { date: "2026-02-01", status: "faite", done: { on: "2026-02-01", note: "" } }),
      sortie("recente", { date: "2027-03-01", status: "faite", done: { on: "2027-03-01", note: "" } }),
      sortie("passee", { date: "2027-03-01" }),
      sortie("annulee", { date: "2027-06-01", status: "annulee" }),
    ], TODAY);
    expect(ids(found.done)).toEqual(["recente", "vieille"]);
    expect(ids(found.past)).toEqual(["passee"]);
    expect(ids(found.cancelled)).toEqual(["annulee"]);
    expect(found.next).toBeNull();
  });
});

describe("compte à rebours", () => {
  it("dit aujourd'hui, demain, dans N jours ou en cours", () => {
    expect(countdown(sortie("a", { date: TODAY }), TODAY)).toEqual({ kind: "aujourdhui" });
    expect(countdown(sortie("a", { date: "2027-03-28" }), TODAY)).toEqual({ kind: "demain" });
    // Le passage à l'heure d'été (28 mars 2027) ne décale rien.
    expect(countdown(sortie("a", { date: "2027-03-30" }), TODAY)).toEqual({ kind: "dans", days: 3 });
    expect(countdown(sortie("a", { date: "2027-11-01" }), "2027-10-30")).toEqual({ kind: "dans", days: 2 });
    expect(countdown(sortie("a", { date: "2027-03-26", days: "2" }), TODAY)).toEqual({ kind: "encours" });
  });
  it("ne compte rien pour une période : elle ne dit pas quand on part", () => {
    expect(countdown(period("2027-03-01", "2027-05-31"), TODAY)).toBeNull();
    expect(countdown(period("2027-04-01", "2027-04-10"), TODAY)).toBeNull();
  });
});
