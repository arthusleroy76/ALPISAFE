import { defineConfig, devices } from "@playwright/test";

/** `E2E_PORT` : pour lancer les parcours de plusieurs worktrees en même temps. */
const PORT = Number(process.env.E2E_PORT ?? 3200);
/** Second serveur, construit avec camptocamp coupé : les variables `NEXT_PUBLIC_*` sont figées au build. */
const PORT_SANS_C2C = PORT + 2;
// Rendu logiciel de WebGL 2 : la carte se dessine aussi sur une machine sans carte graphique.
const webgl = { args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] };

export default defineConfig({
  testDir: "tests/e2e",
  timeout: 60_000,
  expect: { timeout: 15_000 },
  fullyParallel: true,
  workers: process.env.CI ? 2 : 3,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [["list"], ["html", { open: "never" }]] : [["list"]],
  use: { baseURL: `http://localhost:${PORT}`, locale: "fr-FR", trace: "retain-on-failure" },
  projects: [
    { name: "ordinateur", use: { ...devices["Desktop Chrome"], viewport: { width: 1280, height: 800 }, launchOptions: webgl }, testIgnore: /(mobile|sans-camptocamp|langues)\.spec\.ts/ },
    { name: "mobile", use: { ...devices["Pixel 7"], launchOptions: webgl }, testMatch: /mobile\.spec\.ts/ },
    { name: "sans-camptocamp", use: { ...devices["Desktop Chrome"], viewport: { width: 1280, height: 800 }, launchOptions: webgl, baseURL: `http://localhost:${PORT_SANS_C2C}` }, testMatch: /(sans-camptocamp|langues)\.spec\.ts/ },
  ],
  webServer: [
    {
      command: `npm run build && npm run start -- --port ${PORT}`,
      url: `http://localhost:${PORT}/fr`,
      timeout: 240_000,
      reuseExistingServer: !process.env.CI,
      // Clé factice : elle fait apparaître la section des webcams ; le relais est simulé dans les parcours.
      env: { WINDY_WEBCAMS_API_KEY: "cle-factice-des-parcours", METEOFRANCE_API_KEY: "cle-factice-meteo-france", SKITOUR_API_KEY: "cle-factice-skitour" },
    },
    {
      // Construit à part (build/parcours-sans-c2c), pour ne pas toucher au build principal.
      // Sert aussi à tester les comptes, le réseau gardiens et les avis partagés allumés (Supabase factice) et les langues des refuges, sans autre build.
      command: `npm run build && npm run start -- --port ${PORT_SANS_C2C}`,
      url: `http://localhost:${PORT_SANS_C2C}/fr`,
      timeout: 240_000,
      reuseExistingServer: !process.env.CI,
      env: {
        ALPISAFE_DIST_DIR: "build/parcours-sans-c2c", NEXT_PUBLIC_C2C_URL: "off",
        WINDY_WEBCAMS_API_KEY: "cle-factice-des-parcours", METEOFRANCE_API_KEY: "cle-factice-meteo-france",
        // Vide : ce serveur tient lieu de site sans clé Skitour, même si un `.env.local` en a une.
        SKITOUR_API_KEY: "",
        NEXT_PUBLIC_REFUGES_LANGUES: "en,it,es,de",
        NEXT_PUBLIC_REFUGES_GARDIENS: "true",
        NEXT_PUBLIC_REFUGES_AVIS: "true",
        NEXT_PUBLIC_ACCOUNTS_ENABLED: "true", NEXT_PUBLIC_SUPABASE_URL: "http://127.0.0.1:54321", NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: "cle-factice-supabase",
      },
    },
  ],
});
