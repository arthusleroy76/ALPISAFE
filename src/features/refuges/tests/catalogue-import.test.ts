import { describe, expect, it } from "vitest";
import { dataLimits } from "@/features/refuges/logique/catalogue/freshness";
import { readCell, readOptions, type Answer, type Cache } from "../../../../scripts/lib/overpass-cells";
import { structure } from "./fixtures-catalogue";

const INSTANCES = ["un", "deux"];
const LAST = "dernier";
const ok: Answer = { status: 200, data: { elements: [], user: "x" } };
const truncated: Answer = { status: 200, data: { elements: [], remark: "runtime error: Query timed out" } };

type Extra = { notBefore?: string; offline?: boolean };

const dated = (day: string | null): Answer => ({ status: 200, data: { elements: [], day } });

function run(answer: (instance: string, box: number[]) => Answer, store = new Map<string, unknown>(), extra: Extra = {}) {
  const calls: string[] = [];
  const logs: string[] = [];
  const pauses: number[] = [];
  const cache: Cache = { read: (key) => store.get(key), write: (key, value) => void store.set(key, value) };
  const result = readCell("N45E006", {
    instances: INSTANCES, last: LAST, cache, today: "2026-12-25",
    sleep: async (ms) => void pauses.push(ms), log: (line) => void logs.push(line), ...extra,
    query: (bbox) => JSON.stringify(bbox),
    ask: async (instance, query) => {
      calls.push(`${instance} ${query}`);
      return answer(instance, JSON.parse(query));
    },
    clean: (data) => ({ ...(data as object), user: undefined }),
    read: (data) => {
      const { remark, day = null } = data as { remark?: string; day?: string | null };
      return remark ? null : { dataDate: day };
    },
  });
  return { result, calls, store, logs, pauses };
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

const limit = { notBefore: "2026-12-20" };
const names = (calls: string[]) => calls.map((c) => c.split(" ")[0]);

describe("réponse plus ancienne que le catalogue publié", () => {
  it("n'est pas gardée : l'instance suivante est essayée, le journal dit pourquoi", async () => {
    const { result, calls, store, logs, pauses } = run((instance) => dated(instance === "un" ? "2026-12-19" : "2026-12-20"), undefined, limit);
    expect(await result).toEqual([expect.objectContaining({ instance: "deux" })]);
    expect(names(calls)).toEqual(["un", "deux"]);
    expect(store.get("N45E006")).toMatchObject({ instance: "deux" });
    expect(logs[0]).toMatch(/N45E006 .*refusé.*2026-12-19.*2026-12-20/);
    expect(Math.max(...pauses)).toBeLessThan(30_000);
  });

  it("toutes en retard : case non lue, sans découpage ni cache", async () => {
    const { result, calls, store } = run(() => dated("2026-12-19"), undefined, limit);
    expect(await result).toBeNull();
    expect(store.size).toBe(0);
    expect(calls.every((c) => c.includes("[6,45,7,46]"))).toBe(true);
  });

  it("sans date de données lisible : refusée s'il y a une limite, gardée sinon", async () => {
    expect(await run(() => dated(null), undefined, limit).result).toBeNull();
    expect(await run(() => dated(null)).result).toHaveLength(1);
  });

  it("les quarts ont la limite de leur case", async () => {
    const { result, store } = run((instance, box) => (whole(box) ? { status: 504 } : dated(instance === "un" ? "2026-12-19" : "2026-12-21")), undefined, limit);
    expect((await result)?.map((part) => part.instance)).toEqual(["deux", "deux", "deux", "deux"]);
    expect(store.get("N45E006-0")).toMatchObject({ instance: "deux" });
  });

  it("première instance en retard : la suivante dit si la demande est trop lourde", async () => {
    const answer = (instance: string, box: number[]) => (instance === "un" ? dated("2026-12-19") : whole(box) ? { status: 504 } : dated("2026-12-21"));
    const { result } = run(answer, undefined, limit);
    expect((await result)?.map((part) => part.instance)).toEqual(["deux", "deux", "deux", "deux"]);
  });

  it.each([["case", "N45E006"],["quart", "N45E006-2"]])("%s du cache trop ancien : l'import s'arrête et dit quoi faire", async (_, old) => {
    const saved = (day: string) => ({ collectedOn: day, instance: "un", data: { elements: [], day } });
    const store = new Map<string, unknown>(old === "N45E006" ? [[old, saved("2026-12-19")]] : [["N45E006", { split: true }],
      ...[0, 1, 2, 3].map((n): [string, unknown] => [`N45E006-${n}`, saved(n === 2 ? "2026-12-19" : "2026-12-21")])]);
    const { result, calls } = run(() => ok, store, limit);
    await expect(result).rejects.toThrow(new RegExp(`${old}.*2026-12-19.*2026-12-20.*--neuf`));
    expect(calls).toEqual([]);
  });
});

describe("import depuis le cache seul", () => {
  it("une case ou un quart absent arrête l'import sans appeler le réseau", async () => {
    for (const store of [new Map<string, unknown>(), new Map<string, unknown>([["N45E006", { split: true }]])]) {
      const { result, calls } = run(() => ok, store, { offline: true });
      await expect(result).rejects.toThrow(/N45E006.*absente du cache/);
      expect(calls).toEqual([]);
    }
  });

  it("les options connues sont lues ; une inconnue ou les deux ensemble sont refusées avec l'usage", () => {
    expect(readOptions([])).toEqual({ fresh: false, offline: false });
    expect(readOptions(["--neuf"])).toEqual({ fresh: true, offline: false });
    expect(readOptions(["--cache"])).toEqual({ fresh: false, offline: true });
    for (const args of [["--neuve"], ["--cache", "x"], ["--neuf", "--cache"]]) expect(() => readOptions(args)).toThrow(/Usage/);
  });
});

describe("limite d'une case", () => {
  const osm = (ref: string, sourceDate: string | null) => ({ source: "osm" as const, ref, url: "", sourceDate, collectedOn: "2026-12-25" });

  it("la plus récente date OpenStreetMap valide des fiches de la case, absentes de la source comprises", () => {
    const limits = dataLimits([
      structure({ references: [osm("node/1", "2026-11-02"), osm("node/2", "2026-13-40")] }),
      structure({ references: [osm("node/3", "2026-12-01"), { ...osm("7", "2026-12-24"), source: "refuges.info" }], missingSince: "2026-12-25" }),
      structure({ lat: 42.5, lng: -1.5, references: [osm("node/4", null)] }),
    ]);
    expect([...limits]).toEqual([["N45E006", "2026-12-01"]]);
  });
});
