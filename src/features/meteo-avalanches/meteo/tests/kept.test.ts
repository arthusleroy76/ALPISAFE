import { describe, expect, it, vi } from "vitest";
import { keepAnswer } from "@/features/meteo-avalanches/meteo/donnees/kept";

const MINUTE = 60_000;
function kept(keepMs?: number) {
  const clock = { time: 0, status: "ok" };
  const load = vi.fn(async () => ({ status: clock.status }));
  return { clock, load, read: keepAnswer(load, () => clock.time, keepMs) };
}

describe("garde d'une réponse de relais", () => {
  it("un seul chargement pendant dix minutes, même à plusieurs demandes à la fois", async () => {
    const { clock, load, read } = kept();
    await Promise.all([read(), read()]);
    clock.time = 9 * MINUTE;
    await read();
    expect(load).toHaveBeenCalledTimes(1);
    clock.time = 11 * MINUTE;
    await read();
    expect(load).toHaveBeenCalledTimes(2);
  });

  it.each([["dix minutes", undefined], ["24 h", 24 * 60 * MINUTE]])("après un échec, nouvel essai au bout d'une minute (garde de %s)", async (_, keepMs) => {
    const { clock, load, read } = kept(keepMs);
    clock.status = "failed";
    await read();
    clock.time = 30_000;
    await read();
    expect(load).toHaveBeenCalledTimes(1);
    clock.time = 61_000;
    await read();
    expect(load).toHaveBeenCalledTimes(2);
  });
});
