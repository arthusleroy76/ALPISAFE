/** Les textes de Refuges & Abris, faits des mots d'une langue. Dates, nombres, pluriels, listes et pays par `Intl`. */
import type { Claim, ClaimField, State, StateField } from "@/features/refuges/logique/catalogue/claims";
import type { OfficialId, OfficialRecord } from "@/features/refuges/logique/catalogue/officiel";
import type { Category, Change, SourceId } from "@/features/refuges/logique/catalogue/structure";
import { parseOpeningHours, readOpeningHours, type Period } from "@/features/refuges/logique/opening";
import type { RefugesWords } from "./fr";
import { LOCALE_TAGS, type RefugeLocale } from "./locales";

const SOURCES: Record<SourceId, string> = { osm: "OpenStreetMap", "refuges.info": "refuges.info" };

const fill = (template: string, values: Record<string, string | number>) =>
  template.replace(/\{(\w+)\}/g, (slot, name: string) => String(values[name] ?? slot));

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

  /** Un jour du mois, ou le mois seul. 2024 : le 29 février s'écrit. */
  const inYear = (month: number, monthDay: number | null) =>
    new Intl.DateTimeFormat(tag, { month: "long", day: monthDay === null ? undefined : "numeric", timeZone: "UTC" }).format(Date.UTC(2024, month, monthDay ?? 1));
  const period = ({ from, fromDay, to, toDay }: Period) => `${inYear(from, fromDay)} – ${inYear(to, toDay)}`;
  const openingHours = (raw: string) => {
    if (locale === "fr") return readOpeningHours(raw);
    const read = parseOpeningHours(raw);
    if (read === "always") return words.always;
    return read && read.map(period).join(words.separator);
  };

  /** La valeur d'une source telle qu'on la lit : les états ont leurs mots, le reste est repris. */
  const valueOf = (claim: Pick<Claim, "field" | "value">) => {
    const word = (words.values[claim.field as StateField] as Record<string, string> | undefined)?.[claim.value]
      ?? (words.factValues as Partial<Record<ClaimField, Record<string, string>>>)[claim.field]?.[claim.value];
    if (word) return word;
    if (claim.value === "oui" || claim.value === "non") return claim.value === "oui" ? words.yes : words.no;
    if (claim.field === "exploitant") return words.operators[claim.value] ?? claim.value;
    if (claim.field === "periodeHabituelle") return openingHours(claim.value) ?? claim.value;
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

  return { refugeLabels, catalogueTexts, officialTexts, frame: words.frame };
}
