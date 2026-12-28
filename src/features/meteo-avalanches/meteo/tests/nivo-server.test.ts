import { readFileSync } from "node:fs";
import { gzipSync } from "node:zlib";
import { describe, expect, it, vi } from "vitest";
import { createNivoRelay } from "@/features/meteo-avalanches/meteo/donnees/nivo-server";

const csv = readFileSync("tests/fixtures/network/mf-nivo-enregistre-2026-12-24.csv", "utf8");
const BASE = "https://mf.exemple.test/NIVOSE";
const noon = Date.UTC(2026, 11, 24, 12);
const gz = () => new Response(gzipSync(csv), { status: 200 });

describe("relais des postes nivo de Météo-France", () => {
  it("lit le fichier de l'année une fois par heure, même sous plusieurs demandes à la fois", async () => {
    let time = noon;
    const fetcher = vi.fn<(url: string) => Promise<Response>>(async () => gz());
    const relay = createNivoRelay({ base: BASE, fetcher, now: () => time });
    const [first] = await Promise.all([relay(), relay()]);
    expect(first.status).toBe("ok");
    expect(first.status === "ok" && first.posts.map((p) => p.label)).toContain("Tignes");
    time += 59 * 60_000;
    await relay();
    expect(fetcher.mock.calls).toEqual([[`${BASE}/nivo_2026.csv.gz`, expect.anything()]]);
    time += 2 * 60_000;
    await relay();
    expect(fetcher).toHaveBeenCalledTimes(2);
  });
  it("ne rend que les postes dont le dernier relevé a moins de 72 h", async () => {
    const relay = createNivoRelay({ base: BASE, fetcher: async () => gz(), now: () => noon + 5 * 86_400_000 });
    expect(await relay()).toMatchObject({ status: "ok", posts: [] });
  });
  it("lit aussi l'année précédente début janvier, même si le fichier de l'année n'existe pas encore", async () => {
    const fetcher = vi.fn(async (url: string) => (url.endsWith("nivo_2027.csv.gz") ? new Response("", { status: 404 }) : gz()));
    const relay = createNivoRelay({ base: BASE, fetcher, now: () => Date.UTC(2027, 0, 1, 8) });
    expect((await relay()).status).toBe("ok");
    expect(fetcher.mock.calls.map(([url]) => url)).toEqual([`${BASE}/nivo_2027.csv.gz`, `${BASE}/nivo_2026.csv.gz`]);
  });
  it("signale l'échec sans insister pendant une minute", async () => {
    let time = noon;
    const fetcher = vi.fn(async () => new Response("panne", { status: 503 }));
    const relay = createNivoRelay({ base: BASE, fetcher, now: () => time });
    expect(await relay()).toEqual({ status: "failed" });
    time += 30_000;
    await relay();
    expect(fetcher).toHaveBeenCalledTimes(1);
    time += 31_000;
    await relay();
    expect(fetcher).toHaveBeenCalledTimes(2);
  });
  it("échoue sur un fichier illisible et ne demande rien quand la source est coupée", async () => {
    expect(await createNivoRelay({ base: BASE, fetcher: async () => new Response("<html>"), now: () => noon })()).toEqual({ status: "failed" });
    const fetcher = vi.fn(async () => gz());
    expect(await createNivoRelay({ base: "off", fetcher })()).toEqual({ status: "failed" });
    expect(fetcher).not.toHaveBeenCalled();
  });

  it("au début de l'année, réunit les hauteurs des deux fichiers avant d'en faire un historique", async () => {
    const file = (...rows: string[]) => new Response(new Uint8Array(gzipSync(["lat;lon;geo_id_wmo;Altitude;name;validity_time;ht_neige;ssfrai", ...rows].join("\n"))));
    const row = (id: string, time: string, depth: string) => `45;6;${id};2000;Poste ${id};${time};${depth};0`;
    const fetcher = async (url: string) =>
      url.endsWith("nivo_2027.csv.gz")
        ? file(row("A", "2027-01-02T07:00:00Z", "0.9"), row("B", "2027-01-02T07:00:00Z", "mq"))
        : file(row("A", "2026-12-31T07:00:00Z", "0.6"), row("B", "2026-12-31T07:00:00Z", "mq"));
    const answer = await createNivoRelay({ base: BASE, fetcher, now: () => Date.UTC(2027, 0, 2, 12) })();
    if (answer.status !== "ok") throw new Error(answer.status);
    const byCode = new Map(answer.posts.map((post) => [post.code, post]));
    expect(byCode.get("A")!.history!.map((day) => day.depth)).toEqual([60, 90]);
    expect(byCode.get("B")!.history).toBeUndefined();
  });
});

