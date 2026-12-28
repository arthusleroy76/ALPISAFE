import { beforeEach, describe, expect, it, vi } from "vitest";
import { GET } from "@/app/api/itineraires/officiels/route";
import { officialServer } from "@/features/itineraires/donnees/official-server";

vi.mock("@/features/itineraires/donnees/official-server", () => ({ officialServer: { list: vi.fn(), pacaRoute: vi.fn(), hgRoute: vi.fn() } }));
const get = (query: string) => GET(new Request(`https://x.test/api/itineraires/officiels?${query}`));

describe("relais des sentiers publics : GET", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(officialServer.list).mockResolvedValue({ status: "ok", routes: [] });
    vi.mocked(officialServer.pacaRoute).mockResolvedValue({ status: "busy" });
    vi.mocked(officialServer.hgRoute).mockResolvedValue({ status: "failed" });
  });
  it("liste une zone de taille raisonnable, et refuse les autres sans rien demander", async () => {
    expect((await get("source=paca&bbox=6.8,44.6,6.9,44.7")).status).toBe(200);
    expect(officialServer.list).toHaveBeenCalledWith("paca", [6.8, 44.6, 6.9, 44.7]);
    for (const query of ["source=paca&bbox=6,44,6.6,44.1", "source=paca&bbox=6,44,6.1,44.6", "source=paca&bbox=6.9,44.6,6.8,44.7", "source=paca", "source=nav&bbox=6.8,44.6,6.9,44.7"])
      expect((await get(query)).status).toBe(400);
    expect(officialServer.list).toHaveBeenCalledTimes(1);
  });
  it("une fiche : numéro à neuf chiffres ou nom sans caractère de contrôle, et 429 ou 502 selon la source", async () => {
    expect((await get("source=paca&id=101000001")).status).toBe(429);
    expect((await get("source=hg&name=Le%20lac%20vert")).status).toBe(502);
    for (const query of ["source=paca&id=25657", "source=paca&id=101000001%20OR%201", "source=hg&name=a%00b", "source=hg&name=a%0Ab", `source=hg&name=${"a".repeat(201)}`])
      expect((await get(query)).status).toBe(400);
    expect(officialServer.pacaRoute).toHaveBeenCalledTimes(1);
    expect(officialServer.hgRoute).toHaveBeenCalledTimes(1);
  });
});
