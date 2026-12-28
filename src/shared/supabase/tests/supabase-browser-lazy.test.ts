import { describe, expect, it, vi } from "vitest";

/** Un chargeur neuf, comptes allumés, dont la bibliothèque ne se charge pas les `failedImports` premières fois. */
async function freshLoader(failedImports: number) {
  vi.resetModules();
  let imports = 0;
  const supabase = { auth: {} };
  const createSupabaseBrowserClient = vi.fn(() => supabase);
  vi.doMock("@/shared/providers", () => ({ providers: { accounts: { enabled: true } } }));
  vi.doMock("@/shared/supabase/supabase-browser", () => {
    imports += 1;
    if (imports <= failedImports) throw new Error("Failed to fetch dynamically imported module");
    return { createSupabaseBrowserClient };
  });
  const { loadSupabaseBrowserClient } = await import("@/shared/supabase/supabase-browser-lazy");
  return { loadSupabaseBrowserClient, supabase, createSupabaseBrowserClient, imports: () => imports };
}

describe("chargeur Supabase du navigateur", () => {
  it("redemande la bibliothèque à l'appel suivant quand le premier import a échoué", async () => {
    const { loadSupabaseBrowserClient, supabase, imports } = await freshLoader(1);

    await expect(loadSupabaseBrowserClient()).rejects.toThrow();

    await expect(loadSupabaseBrowserClient()).resolves.toBe(supabase);
    expect(imports()).toBe(2);
  });

  it("ne charge la bibliothèque et ne crée le client qu'une fois quand l'import réussit", async () => {
    const { loadSupabaseBrowserClient, supabase, createSupabaseBrowserClient, imports } = await freshLoader(0);

    const [first, second] = await Promise.all([loadSupabaseBrowserClient(), loadSupabaseBrowserClient()]);
    const third = await loadSupabaseBrowserClient();

    expect([first, second, third]).toEqual([supabase, supabase, supabase]);
    expect(first).toBe(third);
    expect(imports()).toBe(1);
    expect(createSupabaseBrowserClient).toHaveBeenCalledTimes(1);
  });
});
