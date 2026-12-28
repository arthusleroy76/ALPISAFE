import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { HydroResult } from "@/features/debits-et-glace/composants/HydroResult";
import type { HydroAnswer } from "@/features/debits-et-glace/logique/hydro";

const NOW = Date.parse("2026-12-28T11:00:00+01:00");
const answer: HydroAnswer = {
  status: "ok", radiusKm: 15, receivedAt: NOW,
  stations: [{ code: "F1", label: "Station fictive", river: null, lat: 47, lng: 11, distanceKm: 4, height: null, flow: { value: 3580, measuredAt: NOW / 1000 - 1800, method: null } }],
};
const render = (over: Partial<Parameters<typeof HydroResult>[0]>) =>
  renderToStaticMarkup(createElement(HydroResult, { answers: [{ country: "at", answer }], closed: [], nowhere: false, askedAt: NOW, ...over }));

describe("mesures et date de la sortie", () => {
  const LATER = "Ta sortie est prévue après ces mesures";
  it("sortie un autre jour : l'écran dit que l'eau aura pu changer", () => {
    expect(render({ outing: { date: "2026-12-31", start: "", severalDays: false } })).toContain(LATER);
  });
  it.each([["le jour même", "2026-12-28"], ["sans date", ""]])("%s : rien de tel", (_name, date) => {
    expect(render({ outing: { date, start: "14:00", severalDays: false } })).not.toContain(LATER);
  });
  it("aucune mesure affichée : rien de tel", () => {
    expect(render({ answers: [{ country: "at", answer: { status: "failed" } }], outing: { date: "2026-12-31", start: "", severalDays: false } })).not.toContain(LATER);
  });
});

it("source coupée sur ce site : dite pour son pays, sans prétendre que tout est hors zone", () => {
  const html = render({ answers: [], closed: ["ch"] });
  expect(html).toContain("Suisse : la source de ce pays est coupée sur ce site");
  expect(html).not.toContain("proche d’aucun de ces territoires");
});
