import { describe, expect, it } from "vitest";
import { readCell, type Answer, type Cache } from "../../../../scripts/lib/overpass-cells";

const INSTANCES = ["un", "deux"];
const LAST = "dernier";
const ok: Answer = { status: 200, data: { elements: [], user: "x" } };
const truncated: Answer = { status: 200, data: { elements: [], remark: "runtime error: Query timed out" } };

function run(answer: (instance: string, box: number[]) => Answer, store = new Map<string, unknown>()) {
  const calls: string[] = [];
  const cache: Cache = { read: (key) => store.get(key), write: (key, value) => void store.set(key, value) };
  const result = readCell("N45E006", {
    instances: INSTANCES, last: LAST, cache, today: "2026-12-25", sleep: async () => {}, log: () => {},
    query: (bbox) => JSON.stringify(bbox),
    ask: async (instance, query) => {
      calls.push(`${instance} ${query}`);
      return answer(instance, JSON.parse(query));
    },
    clean: (data) => ({ ...(data as object), user: undefined }),
    readable: (data) => !(data as { remark?: string }).remark,
  });
  return { result, calls, store };
}

const whole = (box: number[]) => box[2] - box[0] === 1;

describe("lecture d'une case", () => {
  it("garde la réponse nettoyée ; une reprise ne redemande rien", async () => {
    const first = run(() => ok);
    expect(await first.result).toEqual([{ collectedOn: "2026-12-25", instance: "un", data: { elements: [], user: undefined } }]);
    const again = run(() => ok, first.store);
    expect(await again.result).toHaveLength(1);
    expect(again.calls).toEqual([]);
  });

  it("passe à l'instance suivante avant de découper", async () => {
    const { result, calls } = run((instance) => (instance === "un" ? { status: 429 } : ok));
    expect(await result).toHaveLength(1);
    expect(calls.map((c) => c.split(" ")[0])).toEqual(["un", "deux"]);
  });

  it.each([["délai", { status: null }], ["504", { status: 504 }], ["réponse tronquée", truncated]] as [string, Answer][])(
    "%s : la case est découpée en quatre, jamais comptée vide", async (_, failure) => {
      const { result, store } = run((_instance, box) => (whole(box) ? failure : ok));
      expect(await result).toHaveLength(4);
      expect(store.get("N45E006")).toEqual({ split: true });
      expect(store.has("N45E006-3")).toBe(true);
    });

  it("un refus de débit ne fait pas découper : nouvel essai, puis la case est déclarée non lue", async () => {
    const { result, calls, store } = run(() => ({ status: 429 }));
    expect(await result).toBeNull();
    expect(store.size).toBe(0);
    expect(calls.every((c) => c.includes("[6,45,7,46]"))).toBe(true);
    expect(calls.filter((c) => c.startsWith(LAST))).toHaveLength(1);
  });

  it("un quart illisible rend la case non lue, les autres quarts restent gardés", async () => {
    const { result, store } = run((_instance, box) => (whole(box) || (box[0] === 6 && box[1] === 45) ? { status: 504 } : ok));
    expect(await result).toBeNull();
    expect(store.has("N45E006-3")).toBe(true);
  });
});
