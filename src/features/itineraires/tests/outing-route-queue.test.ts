import { describe, expect, it, vi } from "vitest";
import { createQueue } from "@/features/itineraires/donnees/routes";

describe("file des fiches comparées", () => {
  it("une demande à la fois, et rien pour un tableau refermé", async () => {
    const queue = createQueue();
    let release = () => {};
    const slow = vi.fn(() => new Promise<string>((resolve) => (release = () => resolve("a"))));
    const dropped = vi.fn(async () => "b");
    const next = vi.fn(async () => "c");
    let open = true;
    const first = queue(slow, () => open);
    const second = queue(dropped, () => open);
    await Promise.resolve();
    open = false;
    const third = queue(next, () => true);
    await new Promise((resolve) => setTimeout(resolve));
    expect(next).not.toHaveBeenCalled();
    release();
    expect(await Promise.all([first, second, third])).toEqual(["a", null, "c"]);
    expect(dropped).not.toHaveBeenCalled();
  });

  it("une demande qui échoue ne bloque pas les suivantes", async () => {
    const queue = createQueue();
    await expect(queue(async () => Promise.reject(new Error("panne")), () => true)).rejects.toThrow("panne");
    expect(await queue(async () => 1, () => true)).toBe(1);
  });
});
