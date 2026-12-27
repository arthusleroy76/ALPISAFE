import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { fr } from "@/shared/i18n/refuges/fr";
import { TextsProvider } from "@/features/refuges/composants/catalogue/texts";
import { describe, expect, it, vi } from "vitest";
import { OfficialBlock } from "@/features/refuges/composants/catalogue/OfficialSources";
import { createOfficial, type OfficialAnswer } from "@/features/refuges/donnees/officiel";
import type { OfficialRecord } from "@/features/refuges/logique/catalogue/officiel";
import { officialTexts } from "@/shared/i18n/fr-refuges-catalogue";

const INDEX = {
  sources: [{ id: "ign", bbox: [5, 43, 8, 47], dataDate: "2026-11-12" }],
  cells: ["N45E006"],
};
const RECORD: OfficialRecord = {
  source: "ign", ref: "S1", name: "Refuge d'essai", nature: "Refuge gardé", altitude: null, distanceM: 12,
  confirmedOn: "2026-01-23", date: "2026-11-12", url: null, unusable: false,
};
const CELL = { cell: "N45E006", structures: { r1: [RECORD] } };
const here = { id: "r1", lat: 45.5, lng: 6.5, countries: ["FR"], region: null };

const fetcher = (files: Record<string, unknown>) =>
  vi.fn(async (input: string | URL | Request) => {
    const body = files[String(input).split("/").pop()!];
    return new Response(body ? JSON.stringify(body) : "", { status: body ? 200 : 404 });
  });

describe("lecture des fiches des organismes publics", () => {
  it("lit l'index puis la seule case utile", async () => {
    const calls = fetcher({ "index.json": INDEX, "N45E006.json": CELL });
    await expect(createOfficial(calls).of(here)).resolves.toEqual({ status: "found", records: [RECORD] });
    expect(calls.mock.calls.map(([url]) => url)).toEqual(["/data/refuges-officiels/index.json", "/data/refuges-officiels/N45E006.json"]);
  });

  it("distingue rien de trouvé, zone non couverte et lecture en échec", async () => {
    const official = createOfficial(fetcher({ "index.json": INDEX, "N45E006.json": CELL }));
    await expect(official.of({ ...here, id: "r2" })).resolves.toEqual({ status: "none" });
    await expect(official.of({ ...here, id: "r3", lat: 47.2, lng: 13, countries: ["AT"] })).resolves.toEqual({ status: "uncovered" });
    await expect(createOfficial(fetcher({})).of(here)).resolves.toEqual({ status: "failed" });
    await expect(createOfficial(fetcher({ "index.json": INDEX })).of(here)).resolves.toEqual({ status: "failed" });
  });
});

const render = (answer: OfficialAnswer | { status: "loading" }) =>
  renderToStaticMarkup(createElement(TextsProvider, { words: fr, locale: "fr" }, createElement(OfficialBlock, { answer, retry: () => {} })));
const found = (part: Partial<OfficialRecord>) => render({ status: "found", records: [{ ...RECORD, ...part }] });

describe("bloc « Selon les organismes publics »", () => {
  it("IGN gardé : nom, nature, classement expliqué, distance et confirmation", () => {
    const html = found({});
    expect(html).toContain("Selon les organismes publics");
    expect(html).toContain("IGN, BD TOPO");
    expect(html).toContain("Refuge d&#x27;essai");
    expect(html).toContain("Refuge gardé");
    expect(html).toContain("C’est le classement du bâtiment");
    expect(html).toContain("12 m d’écart de position");
    expect(html).toContain("Confirmé par l’IGN le 23 janvier 2026.");
  });

  it("sans date de confirmation : dit, avec la date de l'édition", () => {
    expect(found({ confirmedOn: null })).toContain("Sans date de confirmation. Édition des données du 12 novembre 2026.");
  });

  it("italien traduit, altitude et date des données", () => {
    const html = found({ source: "trente", nature: "RIFUGIO ESCURSIONISTICO", altitude: 2496, confirmedOn: null, date: "2021-01-01" });
    expect(html).toContain("Refuge de randonnée");
    expect(html).toContain("2 496 m".replace(" ", "\u202f"));
    expect(html).toContain("1er janvier 2021");
  });

  it("swisstopo : hébergement d'hiver, sans dire qu'il est ouvert, lien du CAS", () => {
    const html = found({ source: "swisstopo", nature: "", confirmedOn: null, date: "2026-11-10", url: "https://www.sac-cas.ch/fr/x" });
    expect(html).toContain("Listé parmi les hébergements d’hiver");
    expect(html).toContain("Cela ne dit pas s’il est ouvert.");
    expect(html).toContain('<a href="https://www.sac-cas.ch/fr/x" target="_blank" rel="noopener noreferrer">Fiche du Club Alpin Suisse</a>');
  });

  it("Vénétie inutilisable : information datée, à vérifier", () => {
    expect(found({ source: "venetie", nature: "Bivacco", unusable: true, confirmedOn: null, date: "2019-01-02" }))
      .toContain("Indiqué inutilisable au 31/12/2018 par la région. Information ancienne, à vérifier.");
  });

  it("trois autres cas, aucun ne dit « officiel »", () => {
    const none = render({ status: "none" });
    expect(none).toContain("Aucune fiche des organismes publics lus n’est reliée à ce lieu. Leurs listes sont partielles : cela ne dit pas qu’il n’existe pas.");
    expect(render({ status: "uncovered" })).toContain("Aucune liste d’un organisme public n’est lue pour cette zone.");
    const failed = render({ status: "failed" });
    expect(failed).toContain("Réessayer");
    expect(failed).not.toContain("Aucun");
    for (const html of [none, failed, found({})]) expect(html).not.toMatch(/officiel|garanti|ouvert\b/i);
  });
});

it("écrit « 1er » pour le premier jour du mois, et l'écart de position en clair", () => {
  expect(officialTexts.date({ ...RECORD, source: "trente", confirmedOn: null, date: "2021-01-01" })).toBe("Données du 1er janvier 2021.");
  expect(officialTexts.distance(4)).toBe("4 m d’écart de position");
});
