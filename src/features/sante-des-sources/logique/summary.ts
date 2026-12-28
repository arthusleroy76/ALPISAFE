import type { SourceState } from "@/features/sante-des-sources/logique/sources";
import { sourceHealthTexts } from "@/shared/i18n/fr-sante-sources";

const ORDER: SourceState[] = ["ok", "failed", "off", "untested"];

/** « 12 sources ont répondu, 1 n'a pas répondu. » : le mot « source » ouvre le premier groupe présent. */
export function summarize(states: SourceState[]) {
  const groups = ORDER.map((state) => ({ state, count: states.filter((other) => other === state).length })).filter(({ count }) => count > 0);
  const parts = groups.map(({ state, count }, index) => {
    const noun = index === 0 ? ` ${count === 1 ? "source" : "sources"}` : "";
    return `${count}${noun} ${sourceHealthTexts.counted[state][count === 1 ? 0 : 1]}`;
  });
  return `${parts.join(", ")}.`;
}
