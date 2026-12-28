import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { OPERATORS } from "@/features/refuges/logique/catalogue/osm";
import { createProviders } from "@/shared/providers";
import { pageMetadata, refugesAlternates, sitemapFor } from "@/shared/seo/site";
import { de } from "@/shared/i18n/refuges/de";
import { en } from "@/shared/i18n/refuges/en";
import { es } from "@/shared/i18n/refuges/es";
import { fr } from "@/shared/i18n/refuges/fr";
import { it as italian } from "@/shared/i18n/refuges/it";
import { openLanguages, TRANSLATED_LOCALES, type RefugeLocale, type TranslatedLocale } from "@/shared/i18n/refuges/locales";
import { refugesTexts } from "@/shared/i18n/refuges/texts";
import { claim } from "./fixtures-catalogue";

const WORDS = { fr, en, it: italian, es, de };
const LOCALES = Object.keys(WORDS) as RefugeLocale[];
const site = { url: "https://exemple.test", indexable: true };

/** Chaque chaîne avec son chemin ; les tables `regions`, `operators` et `natures` sont libres d'une langue à l'autre. */
function flatten(value: unknown, at = ""): [string, string][] {
  if (typeof value === "string") return [[at, value]];
  return Object.entries(value as object).flatMap(([key, child]) => (["regions", "operators", "natures"].includes(key) ? [] : flatten(child, `${at}.${key}`)));
}
const slots = (text: string) => [...text.matchAll(/\{\w+\}/g)].map(([slot]) => slot).sort();

describe("mots des cinq langues", () => {
  const reference = flatten(fr);
  it.each(LOCALES)("%s : mêmes clés, mêmes emplacements, rien de vide", (locale) => {
    const own = new Map(flatten(WORDS[locale]));
    expect([...own.keys()].sort()).toEqual(reference.map(([key]) => key).sort());
    for (const [key, text] of reference) {
      expect(slots(own.get(key)!), key).toEqual(slots(text));
      // Le séparateur est une ponctuation entourée d'espaces.
      expect(own.get(key)!.trim(), key).not.toBe("");
    }
    for (const value of [...Object.values(WORDS[locale].regions), ...Object.values(WORDS[locale].operators), ...Object.values(WORDS[locale].official.natures)]) expect(value.trim()).not.toBe("");
  });
});

describe("mots qui trompaient", () => {
  it("de : ni « Ort » (le village) ni « Bankkarte » (la carte de débit)", () => {
    expect(de.facts.carte).toBe("Kartenzahlung");
    expect(Object.values(de.limits.chiens).join()).toContain("Regeln in der Umgebung");
    expect(de.limits.fermeACle.non).toBe("Das heißt nicht, dass die Unterkunft geöffnet ist.");
  });

  it("en : paiement par carte et règles des environs", () => {
    expect(en.facts.carte).toBe("Card payment");
    for (const limit of Object.values(en.limits.chiens)) expect(limit).toBe("This says nothing about the dormitories or about rules in the surrounding area.");
  });

  it.each(LOCALES)("%s : sous la capacité d'hiver, ni période ni places libres promises", (locale) => {
    const sentence = {
      fr: "Cela ne dit ni quand il est ouvert ni s’il y reste de la place.",
      en: "This does not say when it is open or whether any places are left.",
      it: "Questo non dice quando è aperto né se restano posti.",
      es: "Esto no dice cuándo está abierto ni si quedan plazas.",
      de: "Das sagt nicht, wann er offen ist und ob noch Plätze frei sind.",
    };
    expect(refugesTexts(WORDS[locale], locale).catalogueTexts.limit("capaciteHiver", "6")).toBe(sentence[locale]);
  });

  it.each(LOCALES)("%s : une place s'écrit au singulier", (locale) => {
    const { catalogueTexts } = refugesTexts(WORDS[locale], locale);
    const one = { fr: "1 place", en: "1 place", it: "1 posto", es: "1 plaza", de: "1 Platz" };
    expect(catalogueTexts.valueOf(claim({ field: "capacite", value: "1" }))).toBe(one[locale]);
  });
});

const read = (folder: string) =>
  readdirSync(path.join("public/data", folder)).filter((name) => name.endsWith(".json")).map((name) => JSON.parse(readFileSync(path.join("public/data", folder, name), "utf8")) as unknown);

function collect(value: unknown, key: string, found = new Set<string>()): Set<string> {
  if (value && typeof value === "object") {
    for (const [name, child] of Object.entries(value)) {
      if (name === key && typeof child === "string" && child) found.add(child);
      else collect(child, key, found);
    }
  }
  return found;
}

/** Régions dont le nom s'écrit pareil qu'en français : à compléter seulement après vérification. */
const SAME_REGION: Record<RefugeLocale, string[]> = {
  fr: [],
  en: ["Aragon", "Auvergne-Rhône-Alpes", "Bourgogne-Franche-Comté", "Burgenland", "Fribourg", "Grand Est", "Jura", "Lucerne", "Navarre", "Neuchâtel", "Nouvelle-Aquitaine", "Occitanie", "Provence-Alpes-Côte d'Azur", "Schwyz", "Tyrol", "Uri", "Valais", "Vaud", "Vorarlberg", "Zurich"],
  it: ["Burgenland", "Grand Est", "Neuchâtel", "Uri", "Vaud", "Vorarlberg"],
  es: ["Burgenland", "Jura", "Neuchâtel", "Nidwald", "Obwald", "Schwyz", "Uri", "Valais", "Vaud", "Vorarlberg"],
  de: ["Auvergne-Rhône-Alpes", "Burgenland", "Grand Est", "Jura", "Nouvelle-Aquitaine", "Provence-Alpes-Côte d'Azur", "Schwyz", "Uri", "Vorarlberg"],
};

describe("valeurs des données publiées", () => {
  const regions = [...collect(read("refuges"), "region")];
  const natures = [...collect(read("refuges-officiels"), "nature")];

  it.each(LOCALES.filter((locale) => locale !== "fr"))("%s : chaque exploitant écrit par l’import a son nom", (locale) => {
    const own = ["Alpenverein Südtirol (AVS)", "Società degli Alpinisti Tridentini (SAT)"];
    const names = OPERATORS.map(([, name]) => name);
    expect(names.filter((name) => !(name in WORDS[locale].operators) && !own.includes(name))).toEqual([]);
    expect(Object.keys(WORDS[locale].operators).filter((name) => !names.includes(name))).toEqual([]);
  });

  it.each(LOCALES.filter((locale) => locale !== "fr"))("%s : chaque région et chaque nature est traduite ou assumée identique", (locale) => {
    expect(regions.length).toBeGreaterThan(30);
    expect(natures.length).toBeGreaterThan(5);
    expect(regions.filter((name) => !(name in WORDS[locale].regions) && !SAME_REGION[locale].includes(name))).toEqual([]);
    expect(natures.filter((name) => !(name in WORDS[locale].official.natures))).toEqual([]);
  });
});

describe("textes par langue", () => {
  const at = (locale: RefugeLocale) => refugesTexts(WORDS[locale], locale);

  it("adresses, régions, pays et listes", () => {
    const { catalogueTexts: t, refugeLabels: l } = at("en");
    expect(l.sheetHref("r1")).toBe("/en/refuges?fiche=r1");
    expect(at("fr").refugeLabels.sheetHref("r1")).toBe("/fr/refuges?fiche=r1");
    expect(t.region("Lombardie")).toBe("Lombardy");
    expect(t.region("Tyrol")).toBe("Tyrol");
    expect(at("fr").catalogueTexts.region("Lombardie")).toBe("Lombardie");
    const run = (locale: RefugeLocale) => at(locale).catalogueTexts.valueOf(claim({ field: "exploitant", value: "Club alpin italien (CAI)" }));
    expect(LOCALES.map(run)).toEqual(["Club alpin italien (CAI)", "Italian Alpine Club (CAI)", "Club Alpino Italiano (CAI)", "Club Alpino Italiano (CAI)", "Italienischer Alpenclub (CAI)"]);
    expect(t.countries(["ES", "FR"])).toBe("Spain and France");
    expect(at("de").catalogueTexts.countries(["CH", "IT"])).toBe("Schweiz und Italien");
  });

  it("horaires : mois et jours écrits par Intl, sans préposition ; l'illisible reste tel quel", () => {
    const value = (locale: RefugeLocale, raw: string) => at(locale).catalogueTexts.valueOf(claim({ field: "periodeHabituelle", value: raw }));
    expect(value("en", "Jun 20-Sep 20")).toBe("20 June – 20 September");
    expect(value("en", "Jun-Sep")).toBe("June – September");
    expect(value("en", "Jun 15-30")).toBe("15 June – 30 June");
    expect(value("en", "Jan-Mar, Jun-Sep")).toBe("January – March; June – September");
    expect(value("de", "Jun 1-Sep 30")).toBe("1. Juni – 30. September");
    expect(value("es", "24/7")).toBe(es.always);
    expect(value("it", "Mo-Su 08:00-20:00")).toBe("tutti i giorni, 08:00–20:00");
    expect(value("it", "Jun 30-15")).toBe("Jun 30-15");
  });

  it("nombres, dates et pluriels ; « 1er » en français seulement", () => {
    expect(at("en").catalogueTexts.date("2026-05-01")).toBe("1 May 2026");
    expect(at("de").catalogueTexts.date("2026-05-01")).toBe("1. Mai 2026");
    expect(at("fr").catalogueTexts.date("2026-05-01")).toBe("1er mai 2026");
    expect(at("de").catalogueTexts.inView(15620)).toContain("15.620");
    expect(at("es").catalogueTexts.filtersActive(2)).toBe(es.page.filtersActive.other.replace("{count}", "2"));
    expect(at("es").catalogueTexts.filtersActive(0)).toBe(es.page.filtersNone);
    expect(at("en").catalogueTexts.unknownAltitude(1)).toContain("its altitude");
  });

  it("l'ordre depuis le centre ne se dit qu'à partir de deux lieux", () => {
    for (const locale of LOCALES) {
      const { inView, inViewFromCentre } = at(locale).catalogueTexts;
      expect([0, 1].map(inViewFromCentre), locale).toEqual([0, 1].map(inView));
      expect(inViewFromCentre(2), locale).not.toBe(inView(2));
    }
  });

  it("états inconnus : en allemand les noms gardent leur majuscule", () => {
    expect(at("de").catalogueTexts.unknownStates(["ouverture"])).toContain(`${de.states.gardiennage} und ${de.states.espaceHiver}`);
    expect(at("en").catalogueTexts.unknownStates(["ouverture"])).toContain("staffing and winter room");
  });

  it("organismes : leur nom suit la langue", () => {
    expect(at("en").officialTexts.sourceName("trente")).toBe(en.official.sourceNames.trente);
  });
});

describe("interrupteur", () => {
  it("vide par défaut, valeurs inconnues et français ignorés, ordre fixe", () => {
    expect(openLanguages(undefined)).toEqual([]);
    expect(openLanguages("")).toEqual([]);
    expect(openLanguages(" de,EN , pt,fr,de")).toEqual(["en", "de"]);
    expect(createProviders({}).catalogue.languages).toEqual([]);
    expect(createProviders({ NEXT_PUBLIC_REFUGES_LANGUES: "en,it,es,de" }).catalogue.languages).toEqual([...TRANSLATED_LOCALES]);
  });

  it("tout fermé quand le catalogue est éteint", () => {
    expect(createProviders({ NEXT_PUBLIC_CATALOGUE_ENABLED: "false", NEXT_PUBLIC_REFUGES_LANGUES: "en" }).catalogue).toEqual({ enabled: false, languages: [] });
  });
});

describe("référencement", () => {
  it("hreflang réciproque entre langues ouvertes, x-default en français, rien pour une langue fermée", () => {
    expect(refugesAlternates(["en", "de"], site)).toEqual({
      fr: "https://exemple.test/fr/refuges", en: "https://exemple.test/en/refuges", de: "https://exemple.test/de/refuges", "x-default": "https://exemple.test/fr/refuges",
    });
    expect(refugesAlternates([], site)).toBeUndefined();
  });

  it("canonical, og:locale et texte alternatif de l'image suivent la langue", () => {
    const meta = pageMetadata({ path: "/en/refuges", title: "A", description: "B", locale: "en", imageAlt: "Map", languages: refugesAlternates(["en"], site) }, site);
    expect(meta.alternates).toEqual({ canonical: "https://exemple.test/en/refuges", languages: refugesAlternates(["en"], site) });
    expect(meta.openGraph).toMatchObject({ locale: "en_GB", images: [{ alt: "Map" }] });
  });

  it("sitemap : les langues ouvertes seulement, aucune sans catalogue", () => {
    const urls = (catalogue: boolean, languages: TranslatedLocale[]) => sitemapFor(site, true, true, true, catalogue, languages).map((entry) => entry.url);
    expect(urls(true, ["it"])).toContain("https://exemple.test/it/refuges");
    expect(urls(true, ["it"])).not.toContain("https://exemple.test/en/refuges");
    expect(urls(false, ["it"]).filter((url) => url.endsWith("/refuges") && !url.includes("outils"))).toEqual([]);
  });
});
