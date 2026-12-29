import { afterEach, describe, expect, it, vi } from "vitest";
import { READERS } from "@/features/climat-glaciers/useGlaciers";

afterEach(() => vi.unstubAllGlobals());

describe("lecture des contours", () => {
  it("une réponse en erreur n'est pas des contours vides, et la demande a un délai", async () => {
    const fetcher = vi.fn<typeof fetch>(async () => new Response("{}", { status: 404 }));
    vi.stubGlobal("fetch", fetcher);
    await expect(READERS.suisse()).rejects.toThrow();
    expect(fetcher.mock.calls[0][1]?.signal).toBeInstanceOf(AbortSignal);
  });
});
