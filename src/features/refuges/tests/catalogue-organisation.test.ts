import { createElement, type ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import OrganisationStep from "@/features/preparation-sorties/composants/parcours/OrganisationStep";
import { newDraft } from "@/features/preparation-sorties/logique/parcours/draft";

const catalogue = vi.hoisted(() => ({ enabled: true }));
vi.mock("@/shared/providers", () => ({ providers: { catalogue, refuges: { enabled: false }, routes: { osm: { enabled: false }, ch: { enabled: false } } } }));
vi.mock("next/dynamic", () => ({ default: () => () => "bloc-catalogue" }));
vi.mock("@/features/preparation-sorties/composants/parcours/Gate", () => ({ Gate: ({ children }: { children: ReactNode }) => children, NeedPlace: () => null }));
vi.mock("@/features/preparation-sorties/composants/parcours/MiniMap", () => ({ MiniMap: () => null }));
vi.mock("@/features/preparation-sorties/composants/parcours/Reasons", () => ({ Reasons: () => null }));
vi.mock("@/features/preparation-sorties/composants/parcours/useTrack", () => ({ useTrackRead: () => ({ track: null, failed: false }) }));
vi.mock("@/features/preparation-sorties/composants/parcours/PrepContext", () => ({
  useStepVisit: () => {},
  useParcours: () => ({ outing: newDraft({ kind: "massif", name: "Vanoise", where: "France", lat: 45.38, lng: 6.83, zoom: 10, source: "alpisafe", url: null }, new Date("2026-12-20T10:00:00"), "a"), update: () => {} }),
}));

describe("refuges du catalogue dans Préparer", () => {
  it.each([true, false])("affichés seulement si le catalogue est branché (%s)", (enabled) => {
    catalogue.enabled = enabled;
    expect(renderToStaticMarkup(createElement(OrganisationStep)).includes("bloc-catalogue")).toBe(enabled);
  });
});
