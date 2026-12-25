import { describe, expect, it } from "vitest";
import { createFrameQueue } from "@/features/accueil/composants/frame-queue";

function fakeFrames() {
  const waiting = new Map<number, () => void>();
  let next = 0;
  return {
    request: (run: () => void) => (waiting.set((next += 1), run), next),
    cancel: (id: number) => void waiting.delete(id),
    flush: () => {
      const runs = [...waiting.values()];
      waiting.clear();
      for (const run of runs) run();
    },
  };
}

describe("createFrameQueue", () => {
  it("exécute chaque tâche une seule fois par image, sans que l'une efface l'autre", () => {
    const frames = fakeFrames();
    const queue = createFrameQueue(frames);
    const ran: string[] = [];
    const follow = () => ran.push("suivre");
    const measure = () => ran.push("mesurer");
    queue.add(follow);
    queue.add(measure);
    queue.add(follow);
    frames.flush();
    expect(ran).toEqual(["suivre", "mesurer"]);
    queue.add(follow);
    frames.flush();
    expect(ran).toEqual(["suivre", "mesurer", "suivre"]);
  });
  it("annule tout ce qui attend", () => {
    const frames = fakeFrames();
    const queue = createFrameQueue(frames);
    const ran: string[] = [];
    queue.add(() => ran.push("jamais"));
    queue.clear();
    frames.flush();
    expect(ran).toEqual([]);
  });
});
