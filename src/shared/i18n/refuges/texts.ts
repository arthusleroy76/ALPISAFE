/** Les textes de Refuges & Abris, faits des mots d'une langue. Dates, nombres, pluriels, listes et pays par `Intl`. */
import { visitAge, type SeenState } from "@/features/refuges/logique/avis";
import type { Claim, ClaimField, State, StateField } from "@/features/refuges/logique/catalogue/claims";
import type { OfficialId, OfficialRecord } from "@/features/refuges/logique/catalogue/officiel";
import type { Category, Change, SourceId } from "@/features/refuges/logique/catalogue/structure";
import type { RefugesWords } from "./fr";
import { LOCALE_TAGS, type RefugeLocale } from "./locales";
import { fill, openingLines, writeOpeningHours } from "./opening-hours";

const SOURCES: Record<SourceId, string> = { osm: "OpenStreetMap", "refuges.info": "refuges.info" };

export function refugesTexts(words: RefugesWords, locale: RefugeLocale) {
  const tag = LOCALE_TAGS[locale];
  const { page, official } = words;
  const number = (value: number) => value.toLocaleString(tag);
  const plural = (forms: { one: string; other: string }, count: number, written = number(count)) =>
    fill(new Intl.PluralRules(tag).select(count) === "one" ? forms.one : forms.other, { count: written });
  const list = (items: string[]) => new Intl.ListFormat(tag).format(items);
  /** Au milieu d'une phrase. En allemand, un nom garde sa majuscule. */
  const inline = (name: string) => (locale === "de" ? name : name.toLocaleLowerCase(tag));
  const countryNames = new Intl.DisplayNames([locale], { type: "region" });
  const countryName = (code: string) => countryNames.of(code) ?? code;

  const day = (value: string) => {
    const written = new Date(`${value}T12:00:00Z`).toLocaleDateString(tag, { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
    return locale === "fr" ? written.replace(/^1 /, "1er ") : written;
  };

  /** La valeur d'une source telle qu'on la lit : les états ont leurs mots, le reste est repris. */
  const valueOf = (claim: Pick<Claim, "field" | "value">) => {
    const word = (words.values[claim.field as StateField] as Record<string, string> | undefined)?.[claim.value]
      ?? (words.factValues as Partial<Record<ClaimField, Record<string, string>>>)[claim.field]?.[claim.value];
    if (word) return word;
    if (claim.value === "oui" || claim.value === "non") return claim.value === "oui" ? words.yes : words.no;
    if (claim.field === "exploitant") return words.operators[claim.value] ?? claim.value;
    if (claim.field === "periodeHabituelle") return writeOpeningHours(claim.value, words, locale) ?? claim.value;
    return claim.field === "capacite" || claim.field === "capaciteHiver" ? plural(words.places, Number(claim.value), claim.value) : claim.value;
  };

  /** Une date de modification chez la source n'est pas une vérification. */
  const when = (claim: Claim) => {
    const dated = claim.confirmedOn ? fill(page.checkedBySource, { date: day(claim.confirmedOn) })
      : claim.sourceDate ? fill(page.modified, { date: day(claim.sourceDate) })
      : page.undated;
    return `${SOURCES[claim.source]}, ${dated}`;
  };

  const fieldName = (field: ClaimField) => words.facts[field as keyof typeof words.facts] ?? words.states[field as StateField];

  /** Partagé par la page Refuges & Abris et par Préparer. */
  const refugeLabels = {
    states: words.states,
    values: words.values as Record<StateField, Record<string, string>>,
    reliability: words.reliability,
    categories: words.categories,
    unnamed: (category: Category) => words.unnamed[category],
    altitude: (metres: number | null) => (metres === null ? words.altitudeUnknown : fill(words.altitude, { metres: number(metres) })),
    notRescue: words.notRescue,
    booking: words.booking,
    credit: (date: string | null) => (date ? fill(words.creditDated, { date }) : words.credit),
    sheet: words.sheet,
    sheetHref: (id: string) => `/${locale}/refuges?fiche=${id}`,
  };

  /** Textes de la page Refuges & Abris. */
  const catalogueTexts = {
    ...page,
    separator: words.separator,
    filtersActive: (count: number) => (count ? plural(page.filtersActive, count, String(count)) : page.filtersNone),
    countryName,
    countries: (codes: string[]) => list(codes.map(countryName)),
    region: (name: string) => words.regions[name] ?? name,
    unknownStates: (known: StateField[]) => {
      const unknown = (["ouverture", "gardiennage", "espaceHiver"] as const).filter((field) => !known.includes(field))
        .map((field) => inline(words.states[field]));
      return unknown.length ? fill(page.unknownStates, { states: list(unknown) }) : "";
    },
    inView: (count: number) => fill(page.inView, { count: number(count) }),
    // Zéro ou un lieu : aucun ordre à annoncer.
    inViewFromCentre: (count: number) => fill(count < 2 ? page.inView : page.inViewFromCentre, { count: number(count) }),
    everywhere: (count: number) => fill(page.everywhere, { count: number(count) }),
    unknownAltitude: (count: number) => plural(page.unknownAltitude, count),
    distance: (metres: number) =>
      fill(page.distance, { distance: metres < 1000 ? `${Math.round(metres / 10) * 10} m` : `${(metres / 1000).toLocaleString(tag, { maximumFractionDigits: 1 })} km` }),
    otherNames: (names: string[]) => fill(page.otherNames, { names: names.join(", ") }),
    coordinates: (lat: number, lng: number) => `${lat.toFixed(5)}, ${lng.toFixed(5)}`,
    state: (field: StateField, state: State) => refugeLabels.values[field][state.value],
    when,
    facts: words.facts,
    /** Ce que la valeur ne dit pas. */
    limit: (field: ClaimField, value: string) => {
      const limit = (words.limits as Partial<Record<ClaimField, string | Record<string, string>>>)[field];
      return typeof limit === "string" ? limit : limit?.[value];
    },
    unknownFacts: (fields: ClaimField[]) => list(fields.map((field) => inline(words.facts[field as keyof typeof words.facts]))),
    valueOf,
    openingLines: (raw: string) => openingLines(raw, words, locale) ?? [raw],
    contradiction: (values: string) => fill(page.contradiction, { values }),
    confirmedOn: (fields: ClaimField[], value: string) => {
      const names = new Set(fields.map(fieldName));
      return fill(page.confirmedOn, { fields: [...names].join(", "), date: day(value) });
    },
    fieldName,
    /** L'ancienne valeur, puis celle qui la remplace : une ligne chacune. */
    changeValues: ({ field, from, to }: Change) => {
      const written = (values: string[]) => values.map((value) => valueOf({ field, value })).join(words.separator);
      return [fill(page.changeFrom, { from: written(from) }), fill(page.changeTo, { to: written(to) })] as const;
    },
    changeDates: ({ source, after, by }: Change) => fill(after ? page.changeBetween : page.changeBy, { source: SOURCES[source], from: after ? day(after) : "", to: day(by) }),
    sourceName: (source: SourceId) => SOURCES[source],
    reference: (modified: string | null, collected: string) =>
      modified ? fill(page.referenceModified, { modified: day(modified), date: day(collected) }) : fill(page.reference, { date: day(collected) }),
    missingSince: (value: string) => fill(page.missingSince, { date: day(value) }),
    date: day,
  };

  /** Bloc de la fiche sur les organismes publics. Leurs noms de lieux ne sont pas traduits. */
  const officialTexts = {
    ...official,
    sourceName: (source: OfficialId) => official.sourceNames[source],
    nature: (record: OfficialRecord) => (record.source === "swisstopo" ? official.winterListed : official.natures[record.nature] ?? record.nature),
    natureNote: (record: OfficialRecord) =>
      record.source === "swisstopo" ? official.winterNote : record.nature === "Refuge gardé" ? official.staffedNote : "",
    altitude: (metres: number) => fill(official.altitude, { metres: number(metres) }),
    distance: (metres: number) => fill(official.distance, { metres: number(metres) }),
    date: (record: OfficialRecord) => {
      const date = day(record.date);
      if (record.source === "swisstopo") return fill(official.listOf, { date });
      if (record.source === "venetie") return fill(official.createdOn, { date });
      if (record.source === "trente") return fill(official.dataOf, { date });
      return record.confirmedOn ? fill(official.confirmedByIgn, { date: day(record.confirmedOn) }) : fill(official.ignEdition, { date });
    },
  };

  const { favorites, visits } = words;
  const score = (value: number) => value.toLocaleString(tag, { maximumFractionDigits: 1 });
  const summary = (forms: { one: string; other: string }, average: number, count: number) => fill(plural(forms, count), { average: score(average) });

  /** Favoris gardés sur l'appareil. */
  const favoriteTexts = {
    ...favorites,
    removeNamed: (name: string) => fill(favorites.removeNamed, { name }),
    removed: (name: string) => fill(favorites.removed, { name }),
  };

  /** Retours de visite : ce qui a été vu s'écrit toujours au passé et daté. */
  const visitTexts = {
    ...visits,
    day,
    age: (visitedOn: string, today: string) => visitAge(visitedOn, today, tag),
    summary: (average: number, count: number) => summary(visits.summary, average, count),
    visit: (visitedOn: string, today: string) => fill(visits.visit, { date: day(visitedOn), age: visitAge(visitedOn, today, tag) }),
    rating: (rating: number) => fill(visits.rating, { rating: number(rating) }),
    seen: (state: SeenState, visitedOn: string) => fill(visits.seen[state], { date: day(visitedOn) }),
    accessSeen: (text: string) => fill(visits.accessSeen, { text }),
    editNamed: (visitedOn: string) => fill(visits.editNamed, { date: day(visitedOn) }),
    removeNamed: (visitedOn: string) => fill(visits.removeNamed, { date: day(visitedOn) }),
    confirmRemove: (visitedOn: string) => fill(visits.confirmRemove, { date: day(visitedOn) }),
    shared: {
      ...visits.shared,
      summary: (average: number, count: number) => summary(visits.shared.summary, average, count),
      publish: (visitedOn: string) => fill(visits.shared.publish, { date: day(visitedOn) }),
    },
  };

  return { refugeLabels, catalogueTexts, officialTexts, favoriteTexts, visitTexts, frame: words.frame };
}
