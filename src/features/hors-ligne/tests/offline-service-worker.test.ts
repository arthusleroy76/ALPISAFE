import vm from "node:vm";
import { describe, expect, it, vi } from "vitest";
import { buildKillSwitchServiceWorkerScript, buildServiceWorkerScript, resolveServiceWorkerVersion } from "@/features/hors-ligne/logique/build-service-worker";

describe("version du service worker", () => {
  it("prend l'identifiant du déploiement Vercel en premier", () => {
    expect(resolveServiceWorkerVersion({ VERCEL_GIT_COMMIT_SHA: "abc123" }, "build-xyz")).toBe("abc123");
  });
  it("retombe sur l'identifiant de build de Next si le déploiement n'en a pas", () => {
    expect(resolveServiceWorkerVersion({}, "build-xyz")).toBe("build-xyz");
  });
  it("retombe sur « dev » hors de tout build connu (serveur de développement)", () => {
    expect(resolveServiceWorkerVersion({}, undefined)).toBe("dev");
  });
});

/**
 * Fait tourner le vrai texte du service worker dans un bac à sable Node (`vm`), avec un `fetch` et un
 * `caches` imités : on vérifie ainsi le script réellement servi, pas une redite de sa logique.
 */
function runServiceWorker(script: string, fetchImpl: (url: string) => Promise<Response>) {
  const listeners: Record<string, (event: unknown) => void> = {};
  const cacheRegistry = new Map<string, Map<string, Response>>();
  const unregister = vi.fn(async () => {});
  const navigate = vi.fn();

  function makeCache(name: string) {
    if (!cacheRegistry.has(name)) cacheRegistry.set(name, new Map());
    const store = cacheRegistry.get(name)!;
    return {
      put: async (request: string | { url: string }, response: Response) => {
        store.set(typeof request === "string" ? request : request.url, response);
      },
      match: async (request: string | { url: string }) => store.get(typeof request === "string" ? request : request.url),
    };
  }

  const caches = {
    open: async (name: string) => makeCache(name),
    keys: async () => [...cacheRegistry.keys()],
    delete: async (name: string) => cacheRegistry.delete(name),
    match: async (request: string | { url: string }) => {
      const key = typeof request === "string" ? request : request.url;
      for (const store of cacheRegistry.values()) if (store.has(key)) return store.get(key);
      return undefined;
    },
  };

  const self: Record<string, unknown> = {
    addEventListener: (type: string, handler: (event: unknown) => void) => {
      listeners[type] = handler;
    },
    skipWaiting: () => {},
    clients: { claim: async () => {}, matchAll: async () => [{ url: "/fr/carte", navigate }] },
    location: { origin: "http://localhost:3200" },
    registration: { unregister },
  };

  const context = { self, caches, fetch: fetchImpl, URL, Response, console, setTimeout, clearTimeout, AbortController };
  vm.createContext(context);
  vm.runInContext(script, context);

  return {
    cacheRegistry,
    unregister,
    navigate,
    /** Appelle le gestionnaire et attend toutes les promesses passées à `event.waitUntil`. */
    async fire(type: string, overrides: Record<string, unknown> = {}): Promise<Response | null> {
      const waiting: Promise<unknown>[] = [];
      const state: { responded: Promise<Response> | null } = { responded: null };
      const event: Record<string, unknown> = {
        waitUntil: (promise: Promise<unknown>) => waiting.push(promise),
        respondWith: (promise: Promise<Response>) => {
          state.responded = promise;
        },
        ...overrides,
      };
      listeners[type](event);
      await Promise.all(waiting);
      return state.responded ? await state.responded : null;
    },
  };
}

const page = (body: string) => new Response(body, { status: 200 });
const asset = () => new Response("/* chunk */", { status: 200 });

describe("installation du service worker (script réel, dans un bac à sable)", () => {
  it("précharge la page de repli et son JavaScript trouvés dans le document", async () => {
    const html = '<html><head><link href="/_next/static/a.css" rel="stylesheet"></head><body><script src="/_next/static/b.js"></script></body></html>';
    const fetchImpl = vi.fn(async (url: string) => {
      if (url === "/fr/hors-ligne") return page(html);
      return asset();
    });
    const worker = runServiceWorker(buildServiceWorkerScript("v-test"), fetchImpl);
    await worker.fire("install");
    const cache = worker.cacheRegistry.get("alpisafe-v-test")!;
    expect(await cache.get("/fr/hors-ligne")).toBeDefined();
    expect(await cache.get("/_next/static/a.css")).toBeDefined();
    expect(await cache.get("/_next/static/b.js")).toBeDefined();
  });

  it("précharge aussi les polices déclarées dans le CSS, invisibles depuis la page", async () => {
    const html = '<html><head><link href="/_next/static/style.css" rel="stylesheet"></head></html>';
    const fetchImpl = vi.fn(async (url: string) => {
      if (url === "/fr/hors-ligne") return page(html);
      if (url === "/_next/static/style.css") return new Response('@font-face{src:url(/_next/static/media/inter.woff2) format("woff2")}', { status: 200 });
      return asset();
    });
    const worker = runServiceWorker(buildServiceWorkerScript("v-test"), fetchImpl);
    await worker.fire("install");
    const cache = worker.cacheRegistry.get("alpisafe-v-test")!;
    expect(await cache.get("/_next/static/media/inter.woff2")).toBeDefined();
  });

  it("échoue quand la page de repli ne répond pas, pour que le navigateur retente plus tard", async () => {
    const fetchImpl = vi.fn(async () => new Response("non", { status: 500 }));
    const worker = runServiceWorker(buildServiceWorkerScript("v-test"), fetchImpl);
    await expect(worker.fire("install")).rejects.toThrow();
  });

  it("échoue quand une ressource de la page de repli ne répond pas", async () => {
    const html = '<script src="/_next/static/manquant.js"></script>';
    const fetchImpl = vi.fn(async (url: string) => (url === "/fr/hors-ligne" ? page(html) : new Response("non", { status: 404 })));
    const worker = runServiceWorker(buildServiceWorkerScript("v-test"), fetchImpl);
    await expect(worker.fire("install")).rejects.toThrow();
  });
});

describe("navigation hors ligne ou trop lente", () => {
  it("sert la page de repli depuis le cache quand le réseau échoue", async () => {
    const fetchImpl = vi.fn(async (url: string) => (url === "/fr/hors-ligne" ? page("<html>repli</html>") : asset()));
    const worker = runServiceWorker(buildServiceWorkerScript("v-test"), fetchImpl);
    await worker.fire("install");

    const failing = vi.fn(async () => {
      throw new Error("hors ligne");
    });
    const request = { method: "GET", url: "http://localhost:3200/fr/carte", mode: "navigate" };
    const respondWith = runServiceWorker(buildServiceWorkerScript("v-test"), failing);
    // Reprend le même cache que l'installation précédente, comme le ferait un vrai service worker actif.
    respondWith.cacheRegistry.set("alpisafe-v-test", worker.cacheRegistry.get("alpisafe-v-test")!);
    const response = (await respondWith.fire("fetch", { request }))!;
    expect(await response.text()).toBe("<html>repli</html>");
  });

  it("coupe une navigation trop lente après 4 s plutôt que d'attendre indéfiniment", async () => {
    vi.useFakeTimers();
    try {
      const html = "<html>repli</html>";
      const installFetch = vi.fn(async (url: string) => (url === "/fr/hors-ligne" ? page(html) : asset()));
      const worker = runServiceWorker(buildServiceWorkerScript("v-test"), installFetch);
      await worker.fire("install");

      const hangLeftOver: Array<(reason: unknown) => void> = [];
      const hangingFetch = vi.fn(
        (input: string | { url: string }, options?: { signal?: AbortSignal }) =>
          new Promise<Response>((resolve, reject) => {
            const url = typeof input === "string" ? input : input.url;
            if (url !== "http://localhost:3200/fr/carte") {
              resolve(asset());
              return;
            }
            hangLeftOver.push(reject);
            options?.signal?.addEventListener("abort", () => reject(new Error("coupé")));
          }),
      );
      const navWorker = runServiceWorker(buildServiceWorkerScript("v-test"), hangingFetch);
      navWorker.cacheRegistry.set("alpisafe-v-test", worker.cacheRegistry.get("alpisafe-v-test")!);
      const request = { method: "GET", url: "http://localhost:3200/fr/carte", mode: "navigate" };
      const responded = navWorker.fire("fetch", { request });
      await vi.advanceTimersByTimeAsync(4000);
      const response = (await responded)!;
      expect(await response.text()).toBe(html);
      hangLeftOver.forEach((reject) => reject(new Error("nettoyage")));
    } finally {
      vi.useRealTimers();
    }
  });
});

describe("programme d'une sortie", () => {
  const html: Record<string, string> = { "/fr/hors-ligne": "<html>repli</html>", "/fr/programme": '<html>programme<script src="/_next/static/p.js"></script></html>' };
  const install = async () => {
    const worker = runServiceWorker(buildServiceWorkerScript("v-test"), async (url) => (url in html ? page(html[url]) : asset()));
    await worker.fire("install");
    return worker.cacheRegistry.get("alpisafe-v-test")!;
  };
  const offline = async (url: string) => {
    const cache = await install();
    const worker = runServiceWorker(buildServiceWorkerScript("v-test"), async () => {
      throw new Error("hors ligne");
    });
    worker.cacheRegistry.set("alpisafe-v-test", cache);
    return (await worker.fire("fetch", { request: { method: "GET", url: `http://localhost:3200${url}`, mode: "navigate" } }))!.text();
  };

  it("précharge la page de lecture et son JavaScript", async () => {
    const cache = await install();
    expect(await cache.get("/fr/programme")).toBeDefined();
    expect(await cache.get("/_next/static/p.js")).toBeDefined();
  });

  it("sert la page de lecture sans réseau à sa seule adresse", async () => {
    expect(await offline("/fr/programme#abc")).toBe(html["/fr/programme"]);
    expect(await offline("/fr/programmes")).toBe(html["/fr/hors-ligne"]);
    expect(await offline("/fr/carte")).toBe(html["/fr/hors-ligne"]);
  });

  it("précharge aussi le carnet d'observations et le sert à sa seule adresse", async () => {
    const pages: Record<string, string> = { ...html, "/fr/observation": "<html>carnet</html>" };
    const worker = runServiceWorker(buildServiceWorkerScript("v-test"), async (url) => (url in pages ? page(pages[url]) : asset()));
    await worker.fire("install");
    const offlineWorker = runServiceWorker(buildServiceWorkerScript("v-test"), async () => {
      throw new Error("hors ligne");
    });
    offlineWorker.cacheRegistry.set("alpisafe-v-test", worker.cacheRegistry.get("alpisafe-v-test")!);
    const read = async (path: string) =>
      (await offlineWorker.fire("fetch", { request: { method: "GET", url: `http://localhost:3200${path}`, mode: "navigate" } }))!.text();
    expect(await read("/fr/observation")).toBe(pages["/fr/observation"]);
    expect(await read("/fr/observations")).toBe(pages["/fr/hors-ligne"]);
  });

  for (const [what, broken] of [["la page de lecture", "/fr/programme"], ["une de ses ressources", "/_next/static/p.js"]]) {
    it(`s'installe quand ${what} ne répond pas, et sert alors la page de repli`, async () => {
      const worker = runServiceWorker(buildServiceWorkerScript("v-test"), async (url) => (url === broken ? new Response("non", { status: 500 }) : url in html ? page(html[url]) : asset()));
      await worker.fire("install");
      const cache = worker.cacheRegistry.get("alpisafe-v-test")!;
      expect(await cache.get("/fr/hors-ligne")).toBeDefined();
      expect(await cache.get("/fr/programme")).toBeUndefined();
      const offlineWorker = runServiceWorker(buildServiceWorkerScript("v-test"), async () => {
        throw new Error("hors ligne");
      });
      offlineWorker.cacheRegistry.set("alpisafe-v-test", cache);
      const response = await offlineWorker.fire("fetch", { request: { method: "GET", url: "http://localhost:3200/fr/programme", mode: "navigate" } });
      expect(await response!.text()).toBe(html["/fr/hors-ligne"]);
    });
  }
});

describe("coupe-circuit (NEXT_PUBLIC_SW=off)", () => {
  it("vide les caches AlpiSafe et se désenregistre à l'activation", async () => {
    const worker = runServiceWorker(buildKillSwitchServiceWorkerScript(), async () => asset());
    worker.cacheRegistry.set("alpisafe-v1", new Map([["/fr/hors-ligne", page("x")]]));
    worker.cacheRegistry.set("autre-cache", new Map([["x", page("x")]]));
    await worker.fire("activate");
    expect(worker.cacheRegistry.has("alpisafe-v1")).toBe(false);
    expect(worker.cacheRegistry.has("autre-cache")).toBe(true);
    expect(worker.unregister).toHaveBeenCalledOnce();
    expect(worker.navigate).toHaveBeenCalledOnce();
  });
});
