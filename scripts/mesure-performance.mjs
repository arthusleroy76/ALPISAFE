/**
 * Mesure de laboratoire en conditions de téléphone simulées, sur un build lancé à part :
 *   npm run build && npm run start -- --port 3201
 *   node scripts/mesure-performance.mjs [http://localhost:3201] [mobile|ordinateur]
 * Donne, par page : FCP, LCP, CLS, la plus longue réponse à un appui (approche de l'INP) et le poids servi.
 * Ce ne sont pas des données d'usage : un vrai téléphone peut être plus lent. Voir docs/performance.md.
 */
import { chromium, devices } from "@playwright/test";
const base = process.argv.find((a) => a.startsWith("http")) ?? "http://localhost:3201";
const browser = await chromium.launch({ args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });
const throttle = !process.argv.includes("ordinateur");
for (const path of ["/fr", "/fr/carte", "/fr/sources", "/fr/securite"]) {
  const context = await browser.newContext(throttle ? { ...devices["Pixel 7"] } : { viewport: { width: 1280, height: 800 } });
  const page = await context.newPage();
  const cdp = await context.newCDPSession(page);
  await cdp.send("Network.enable");
  if (throttle) {
    // Comme Lighthouse « mobile » : 150 ms d'aller-retour, 1,6 Mb/s, processeur 4 fois plus lent.
    await cdp.send("Network.emulateNetworkConditions", { offline: false, latency: 150, downloadThroughput: 1.6e6 / 8, uploadThroughput: 750e3 / 8 });
    await cdp.send("Emulation.setCPUThrottlingRate", { rate: 4 });
  }
  const bytes = { js: 0, css: 0, font: 0, other: 0 };
  const types = new Map();
  cdp.on("Network.responseReceived", (e) => types.set(e.requestId, { type: e.type, url: e.response.url }));
  cdp.on("Network.loadingFinished", (e) => {
    const t = types.get(e.requestId); if (!t || !t.url.startsWith(base)) return;
    const k = t.type === "Script" ? "js" : t.type === "Stylesheet" ? "css" : t.type === "Font" ? "font" : "other";
    bytes[k] += e.encodedDataLength;
  });
  await page.addInitScript(() => {
    window.__lcp = 0; window.__cls = 0;
    new PerformanceObserver((l) => l.getEntries().forEach((e) => (window.__lcp = e.startTime))).observe({ type: "largest-contentful-paint", buffered: true });
    new PerformanceObserver((l) => l.getEntries().forEach((e) => { if (!e.hadRecentInput) window.__cls += e.value; })).observe({ type: "layout-shift", buffered: true });
    window.__inp = 0;
    new PerformanceObserver((l) => l.getEntries().forEach((e) => { if (e.interactionId) window.__inp = Math.max(window.__inp, e.duration); })).observe({ type: "event", durationThreshold: 16, buffered: true });
  });
  await page.goto(`${base}${path}`, { waitUntil: "load" });
  await page.waitForTimeout(throttle ? 8000 : 3000);
  // Un appui réel par page, pour approcher l'INP : un onglet du panneau sur la carte, le thème ou un lien ailleurs.
  const target = path === "/fr/carte" ? page.getByRole("tab", { name: "Explorer" }) : path === "/fr" ? page.getByRole("button", { name: "Tourner le relief vers la droite" }) : page.getByRole("button", { name: /thème/i }).first();
  if (await target.count()) await (throttle ? target.tap() : target.click()).catch(() => {});
  await page.waitForTimeout(1500);
  const m = await page.evaluate(() => ({ fcp: Math.round(performance.getEntriesByName("first-contentful-paint")[0]?.startTime ?? 0), lcp: Math.round(window.__lcp), cls: +window.__cls.toFixed(3), appui: Math.round(window.__inp) }));
  console.log(path.padEnd(14), JSON.stringify(m), "Ko locaux :", Object.fromEntries(Object.entries(bytes).map(([k, v]) => [k, Math.round(v / 1024)])));
  await context.close();
}
await browser.close();
