import { defineConfig, devices } from "@playwright/test";

const PORT = 3200;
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
    { name: "ordinateur", use: { ...devices["Desktop Chrome"], viewport: { width: 1280, height: 800 }, launchOptions: webgl }, testIgnore: /mobile\.spec\.ts/ },
    { name: "mobile", use: { ...devices["Pixel 7"], launchOptions: webgl }, testMatch: /mobile\.spec\.ts/ },
  ],
  webServer: {
    command: `npm run build && npm run start -- --port ${PORT}`,
    url: `http://localhost:${PORT}/fr`,
    timeout: 240_000,
    reuseExistingServer: !process.env.CI,
    // Clé factice : elle fait apparaître la section des webcams ; le relais est simulé dans les parcours.
    env: { WINDY_WEBCAMS_API_KEY: "cle-factice-des-parcours", METEOFRANCE_API_KEY: "cle-factice-meteo-france" },
  },
});
