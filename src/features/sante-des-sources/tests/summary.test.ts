import { describe, expect, it } from "vitest";
import { summarize } from "@/features/sante-des-sources/logique/summary";
import { RELAYED_SOURCES, type SourceState } from "@/features/sante-des-sources/logique/sources";

const states = (counts: Partial<Record<SourceState, number>>) =>
  Object.entries(counts).flatMap(([state, count]) => Array<SourceState>(count).fill(state as SourceState));

describe("résumé de l’état des sources", () => {
  it("accorde au pluriel et au singulier", () => {
    expect(summarize(states({ ok: 12, failed: 1, off: 2, untested: 1 }))).toBe("12 sources ont répondu, 1 n’a pas répondu, 2 sont éteintes, 1 n’est pas testée.");
    expect(summarize(states({ ok: 1, failed: 2, off: 1, untested: 2 }))).toBe("1 source a répondu, 2 n’ont pas répondu, 1 est éteinte, 2 ne sont pas testées.");
  });

  it("ne dit rien d’un groupe vide, et nomme les sources dans le premier groupe présent", () => {
    expect(summarize(states({ ok: 3 }))).toBe("3 sources ont répondu.");
    expect(summarize(states({ failed: 1, off: 2 }))).toBe("1 source n’a pas répondu, 2 sont éteintes.");
  });

  it("garde un identifiant par source relayée", () => {
    expect(new Set(RELAYED_SOURCES.map((source) => source.id)).size).toBe(RELAYED_SOURCES.length);
  });
});
