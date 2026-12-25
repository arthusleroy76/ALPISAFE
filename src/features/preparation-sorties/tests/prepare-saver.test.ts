import { describe, expect, it } from "vitest";
import { createSaver } from "@/features/preparation-sorties/composants/parcours/saver";
import { newDraft } from "@/features/preparation-sorties/logique/parcours/draft";

const place = { kind: "massif" as const, name: "Écrins", where: "France", lat: 44.92, lng: 6.33, zoom: 10.8, source: "alpisafe" as const, url: null };
const version = (title: string, id = "s1") => ({ ...newDraft(place, new Date(0), id), title });
const settle = async () => { for (let i = 0; i < 30; i++) await Promise.resolve(); };

/** Un stockage dont chaque écriture attend qu'on la termine. */
function store() {
  const log: string[] = [];
  const waiting: ((ok: boolean) => void)[] = [];
  const wait = (label: string) => new Promise<void>((resolve, reject) => {
    waiting.push((ok) => (ok ? (log.push(label), resolve()) : reject(new Error("plein"))));
  });
  const saver = createSaver((o) => wait(`put ${o.title}`).then(() => o), (id) => wait(`delete ${id}`), async () => null);
  const finish = async (ok = true) => {
    await settle();
    waiting.shift()!(ok);
    await settle();
  };
  return { log, saver, finish, waiting };
}

describe("file d'écriture d'une préparation", () => {
  it("écrit la dernière version, une écriture à la fois", async () => {
    const { log, saver, finish, waiting } = store();
    saver.stage(version("a"));
    const first = saver.flush();
    await settle();
    saver.stage(version("b"));
    saver.stage(version("c"));
    const second = saver.flush();
    await settle();
    expect(waiting).toHaveLength(1);
    await finish();
    await finish();
    expect(log).toEqual(["put a", "put c"]);
    expect((await first).written.map((o) => o.title)).toEqual(["a"]);
    expect((await second).written.map((o) => o.title)).toEqual(["c"]);
    expect(saver.pending("s1")).toBeUndefined();
  });

  it("garde une écriture échouée et la réessaie au passage suivant", async () => {
    const { log, saver, finish } = store();
    saver.stage(version("a"));
    const first = saver.flush();
    await finish(false);
    expect((await first).failed).toBe(true);
    expect(saver.pending("s1")?.title).toBe("a");
    saver.stage(version("b"));
    void saver.flush();
    await finish();
    expect(log).toEqual(["put b"]);
  });

  it("ne réécrit jamais une sortie supprimée", async () => {
    const { log, saver, finish, waiting } = store();
    saver.stage(version("a"));
    void saver.flush();
    await settle();
    saver.stage(version("b"));
    const removed = saver.remove("s1");
    saver.stage(version("c"));
    void saver.flush();
    await finish();
    await finish();
    await removed;
    expect(log).toEqual(["put a", "delete s1"]);
    expect(waiting).toHaveLength(0);
  });

  it("garde la version à écrire quand la suppression échoue", async () => {
    const { saver, finish } = store();
    saver.stage(version("a"));
    const caught = saver.remove("s1").then(() => false, () => true);
    await finish(false);
    expect(await caught).toBe(true);
    expect(saver.pending("s1")?.title).toBe("a");
  });
});
