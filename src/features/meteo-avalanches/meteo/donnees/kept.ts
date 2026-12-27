/** Garde côté serveur d'une réponse de relais : dix minutes, une seule après un échec, une seule demande à la fois. */
const KEEP_MS = 10 * 60_000;
const RETRY_MS = 60_000;

export function keepAnswer<T extends { status: string }>(load: () => Promise<T>, now: () => number, keepMs = KEEP_MS) {
  let kept: { answer: Promise<T>; until: number } | null = null;
  return (): Promise<T> => {
    if (!kept || now() >= kept.until) {
      const entry = { answer: load(), until: now() + keepMs };
      void entry.answer.then((answer) => { if (answer.status === "failed") entry.until = now() + RETRY_MS; });
      kept = entry;
    }
    return kept.answer;
  };
}
