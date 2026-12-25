import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import RouteComparator from "@/features/itineraires/composants/RouteComparator";

vi.mock("@/shared/providers", async (original) => {
  const actual = await original<typeof import("@/shared/providers")>();
  return { ...actual, providers: { ...actual.providers, weather: { enabled: false, url: "" } } };
});

describe("météo coupée sur ce site", () => {
  it("ni bouton ni date, et c'est dit", () => {
    const html = renderToStaticMarkup(createElement(RouteComparator, { routes: [], details: async () => null, onBack: () => {} }));
    expect(html).toContain("La météo n’est pas disponible sur ce site");
    expect(html).not.toContain("Demander la météo au point haut");
    expect(html).not.toContain('type="date"');
  });
});
