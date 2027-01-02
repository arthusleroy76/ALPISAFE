/**
 * Lecture d'OpenStreetMap (ODbL) pour le catalogue. Un import n'est jamais une confirmation :
 * ni ouverture ni gardiennage n'en sont tirés.
 */
import { httpsLink } from "@/features/refuges/logique/opening";
import type { Bbox } from "@/shared/geo/geo";
import { isDay, object, text, type Raw } from "@/shared/validation/read";
import type { Claim, ClaimField, ServiceField } from "./claims";
import { readEmails, readPhones, type Read } from "./contacts";
import type { Category, OtherName, Reference, Structure } from "./structure";

/** Les objets de la case, puis pour chaque pays et région la liste de ceux qui s'y trouvent. */
export function catalogueQuery([west, south, east, north]: Bbox, countries: string[]): string {
  const codes = countries.join("|");
  const members = (set: string) => `foreach.${set}->.a(.a out tags;nwr.h(area.a);out ids;);`;
  return [
    `[out:json][timeout:90][bbox:${south},${west},${north},${east}];`,
    `(nwr["tourism"~"^(alpine_hut|wilderness_hut)$"];nwr["amenity"="shelter"]["shelter_type"~"^(basic_hut|bivouac)$"];)->.h;`,
    `.h out meta center;`,
    `area["ISO3166-1"~"^(${codes})$"]->.c;${members("c")}`,
    `area["ISO3166-2"~"^(${codes})-"]["admin_level"="4"]->.r;${members("r")}`,
  ].join("");
}

export type Found = { element: Raw; countries: string[]; region: string | null };

// Les messageries seulement en clé entière ou après « contact: » : « railway:signal » n'est à personne.
const PERSONAL_TAG = /(^|:|_)(phones?|emails?|e-mails?|mail|telephone|tel|gsm|fax|mobile|whatsapp)(?![a-z])|^(contact:)?(sms|viber|telegram|signal)$/i;

/** Les seules balises de contact lues, et seulement pour un refuge. */
const CONTACT_TAGS = { telephone: ["phone", "contact:phone"], courriel: ["email", "contact:email"] } as const;

type ContactField = keyof typeof CONTACT_TAGS;
export type Held = Record<ContactField, number>;

/** Ce que chaque balise de contact laisse publier, et le compte des valeurs retenues, sans les garder. */
function readContacts(tags: Raw) {
  const kept: { field: ContactField; key: string; values: string[] }[] = [];
  const held: Held = { telephone: 0, courriel: 0 };
  if (categoryOf(tags) !== "refuge") return { kept, held };
  for (const field of Object.keys(CONTACT_TAGS) as ContactField[]) {
    const refused = new Set<string>();
    for (const key of CONTACT_TAGS[field]) {
      const read: Read = field === "telephone" ? readPhones(text(tags[key])) : readEmails(text(tags[key]), text(tags.name));
      if (read.kept.length) kept.push({ field, key, values: read.kept });
      for (const value of read.held) refused.add(value.replace(/[\s().-]/g, "").toLowerCase());
    }
    held[field] = refused.size;
  }
  return { kept, held };
}

/**
 * Aucun compte de contributeur ni balise personnelle n'est gardé, même dans le cache de travail : un téléphone ou un
 * e-mail de refuge n'y entre que filtré.
 */
export function withoutPersonalData(json: unknown): Raw & { elements?: Raw[] } {
  const response = object(json);
  if (!Array.isArray(response.elements)) return response;
  const elements = response.elements.map((raw) => {
    const element = { ...object(raw) };
    for (const key of ["user", "uid", "changeset", "version"]) delete element[key];
    if (!element.tags) return element;
    const tags = object(element.tags);
    const clean = Object.fromEntries(Object.entries(tags).filter(([key]) => !PERSONAL_TAG.test(key)));
    const { kept, held } = readContacts(tags);
    for (const { key, values } of kept) {
      clean[key] = values.join(";");
      if (tags[`check_date:${key}`]) clean[`check_date:${key}`] = tags[`check_date:${key}`];
    }
    element.tags = clean;
    if (held.telephone || held.courriel) element.contactHeld = held;
    return element;
  });
  return { ...response, elements };
}

export const NO_COUNTRY = "hors des pays de la zone";

/**
 * `null` : réponse illisible ou tronquée (Overpass hors délai répond 200 avec une `remark`), ou des objets sans
 * aucune zone de pays. Les zones demandées sont listées même vides : leur absence est une panne, pas un « hors zone ».
 */
export function readResponse(json: unknown): { found: Found[]; dataDate: string | null } | null {
  const { elements, remark, osm3s } = object(json);
  if (!Array.isArray(elements) || text(remark)) return null;
  const objects = new Map<string, { element: Raw; countries: Set<string>; regions: Set<string> }>();
  let area: Raw | null = null;
  let countryAreas = 0;
  for (const raw of elements) {
    const element = object(raw);
    if (element.type === "area") {
      area = object(element.tags);
      if (area["ISO3166-1"] && !area["ISO3166-2"]) countryAreas++;
      continue;
    }
    const key = `${element.type}/${element.id}`;
    if (!area) {
      objects.set(key, { element, countries: new Set(), regions: new Set() });
      continue;
    }
    const member = objects.get(key);
    const region = text(area["name:fr"]) || text(area.name);
    if (area["ISO3166-2"]) {
      if (region) member?.regions.add(region);
    } else {
      member?.countries.add(text(area["ISO3166-1"]));
    }
  }
  if (objects.size && !countryAreas) return null;
  const day = text(object(osm3s).timestamp_osm_base).slice(0, 10);
  return {
    dataDate: isDay(day) ? day : null,
    found: [...objects.values()].map(({ element, countries, regions }) => ({
      element, countries: [...countries].sort(), region: regions.size === 1 ? [...regions][0] : null,
    })),
  };
}

const BIVOUAC_NAME = /bivacc|bivouac|biwak|bivak|vivac/i;

/** Le nom peut dire « bivouac », jamais contredire une balise de refuge. */
function categoryOf(tags: Raw): Category | null {
  const hut = tags.tourism === "alpine_hut" || tags.tourism === "wilderness_hut";
  const shelter = tags.amenity === "shelter" && (tags.shelter_type === "basic_hut" || tags.shelter_type === "bivouac");
  if (!hut && !shelter) return null;
  if (tags.shelter_type === "bivouac") return "bivouac";
  if (tags.tourism === "alpine_hut") return "refuge";
  if (BIVOUAC_NAME.test(text(tags.name))) return "bivouac";
  return tags.tourism === "wilderness_hut" ? "cabane" : "abri";
}

/** Clubs et organismes rendus sous leur nom usuel : le texte d'origine, qui peut nommer quelqu'un, n'est pas gardé. */
export const OPERATORS: [RegExp, string][] = [
  [/Club Alpin Français|FFCAM|(?<!\p{L})CAF(?!\p{L})/u, "Club alpin français (FFCAM)"],
  [/Alpenverein Südtirol|(?<!\p{L})AVS(?!\p{L})/u, "Alpenverein Südtirol (AVS)"],
  [/Österreichische[rn]? Alpenverein|(?<!\p{L})ÖAV(?!\p{L})/u, "Club alpin autrichien (ÖAV)"],
  [/Deutsche[rn]? Alpenverein|(?<!\p{L})DAV(?!\p{L})/u, "Club alpin allemand (DAV)"],
  [/Schweizer Alpen.?Club|Club Alpin Suisse|Club Alpino Svizzero|(?<!\p{L})(SAC|CAS)(?!\p{L})/u, "Club alpin suisse (CAS)"],
  [/Club Alpino Italiano|(?<!\p{L})C\.?A\.?I\.?(?!\p{L})/u, "Club alpin italien (CAI)"],
  [/Società degli Alpinisti Tridentini|(?<!\p{L})SAT(?!\p{L})/u, "Società degli Alpinisti Tridentini (SAT)"],
  [/Planinsk[ao] (zveza|društvo)|(?<!\p{L})PZS(?!\p{L})/u, "Club de montagne slovène (PZS)"],
  [/Liechtensteiner Alpenverein/u, "Club alpin du Liechtenstein"],
  [/Naturfreunde|Amis de la Nature/u, "Amis de la Nature"],
  [/(?<!\p{L})FEEC(?!\p{L})|Federació d.Entitats Excursionistes/u, "Fédération excursionniste de Catalogne (FEEC)"],
  [/(?<!\p{L})FEDME(?!\p{L})|Federación Española de Deportes de Montaña/u, "Fédération espagnole de montagne (FEDME)"],
  [/Parc national|Parco Nazionale|Parque Nacional|Nationalpark/iu, "Parc national"],
  [/Office National des Forêts|(?<!\p{L})ONF(?!\p{L})/u, "Office national des forêts (ONF)"],
];

const oneOf = (values: Record<string, string>) => (value: string) => (Object.hasOwn(values, value) ? values[value] : null);
const count = (value: string) => (/^[1-9]\d{0,3}$/.test(value) ? value : null);
const yesNo = oneOf({ yes: "oui", no: "non" });

const written = (yes: string[], no: string[] = ["no"]) => (value: string) =>
  yes.includes(value) ? "oui" : no.includes(value) ? "non" : null;

/**
 * Champ, puis chaque balise avec sa lecture. Un seul « oui » suffit ; `everyNo` : « non » seulement si toutes les
 * balises l'écrivent (pas de cheminée ne dit rien du poêle).
 */
const SERVICES: { field: ServiceField; tags: [string, (value: string) => string | null][]; everyNo?: true }[] = [
  { field: "douche", tags: [["shower", written(["yes", "hot", "cold"])]] },
  { field: "toilettes", tags: [["toilets", yesNo]] },
  { field: "chauffage", tags: [["fireplace", written(["yes", "stove"])], ["stove", written(["yes", "wood"])]], everyNo: true },
  { field: "matelas", tags: [["mattress", (value) => (count(value) ? "oui" : yesNo(value))]] },
  { field: "repas", tags: [["food", written(["yes", "prepared_meals"])], ["dinner", written(["yes"], [])]] },
  { field: "electricite", tags: [["power_supply", yesNo], ["electricity", written(["yes", "solar", "grid"], ["no", "none"])]] },
  { field: "fauteuil", tags: [["wheelchair", yesNo]] },
];

/** Une valeur lue, avec les balises dont elle dépend : elle n'est vérifiée que si toutes le sont. */
type Stated = { keys: string[]; value: string };

/** Une lecture par balise qui donne seule la valeur ; un « non » `everyNo` tient à toutes les balises ensemble. */
function readService({ tags: keys, everyNo }: (typeof SERVICES)[number], tags: Raw): Stated[] {
  const read = keys.map(([key, value]) => ({ key, value: value(text(tags[key])) }));
  const saying = (value: string) => read.filter((entry) => entry.value === value).map((entry) => entry.key);
  const [yes, no] = [saying("oui"), saying("non")];
  if (yes.length) return yes.map((key) => ({ keys: [key], value: "oui" }));
  if (everyNo) return no.length === read.length ? [{ keys: no, value: "non" }] : [];
  return no.map((key) => ({ keys: [key], value: "non" }));
}

const EMAIL = /[\w.+-]+@[\w-]+\.\w/;
const WEB_ADDRESS = /https?:\/\/|www\.|\b(?=[\w-]*[a-z])[\w-]{2,}\.(?:com|org|net|info|eu|fr|it|ch|at|de|si|es|ad|li)\b/;
/** Jours et plages d'années : huit chiffres qui ne sont pas un numéro. */
const DATES = /(?<!\d)(?:20\d\d[-./]\d{1,2}[-./]\d{1,2}|\d{1,2}[-./]\d{1,2}[-./]20\d\d|20\d\d ?- ?20\d\d)(?!\d)/g;
const PHONE_LIKE = /\d(?:[ .()/-]*\d){7,}/;

/** Un texte libre qui porte un e-mail, une adresse web ou un numéro n'est pas gardé. */
const hasContact = (value: string) => EMAIL.test(value) || WEB_ADDRESS.test(value) || PHONE_LIKE.test(value.replace(DATES, "x"));

function linkOf(value: string): string | null {
  const link = httpsLink(value);
  return link && !EMAIL.test(link.replace(/%40/gi, "@")) ? link : null;
}

/** Champ, balises lues, lecture. La première valeur lue gagne. */
const CLAIMS: [ClaimField, string[], (value: string) => string | null][] = [
  ["periodeHabituelle", ["opening_hours"], (value) => (hasContact(value) ? null : value)],
  ["espaceHiverExistant", ["winter_room"], yesNo],
  ["capacite", ["capacity"], count],
  ["lits", ["beds"], count],
  // Deux balises, deux lectures : des valeurs différentes restent toutes deux, des valeurs égales une seule.
  ["capaciteHiver", ["capacity:winter_room"], count],
  ["capaciteHiver", ["winter_room:capacity"], count],
  ["eau", ["drinking_water"], yesNo],
  ["reservation", ["reservation"], oneOf({ required: "obligatoire", recommended: "conseillee" })],
  ["reservationPossible", ["reservation"], oneOf({ yes: "oui", no: "non", members_only: "membres" })],
  ["cuisine", ["kitchen"], yesNo],
  ["chiens", ["dog"], oneOf({ yes: "admis", no: "non-admis", leashed: "laisse", on_request: "sur-demande" })],
  ["especes", ["payment:cash"], oneOf({ yes: "acceptees", only: "uniquement" })],
  ["nuitee", ["fee"], oneOf({ yes: "payante", no: "gratuite" })],
  ["fermeACle", ["locked"], yesNo],
  ["exploitant", ["operator"], (value) => OPERATORS.find(([pattern]) => pattern.test(value))?.[1] ?? null],
  ["site", ["website", "contact:website"], linkOf],
  ["siteReservation", ["reservation:website", "website:reservation"], linkOf],
];

const CARD_TAGS = ["payment:credit_cards", "payment:debit_cards", "payment:cards"] as const;

/**
 * « non » quand toute carte est refusée : `cards=no`, les deux cartes à `no`, ou espèces seulement. Les deux
 * lectures peuvent être vraies à la fois : la fiche dit alors que la source se contredit.
 */
function readCard(tags: Raw): Stated[] {
  const is = (key: string, value: string) => text(tags[key]) === value;
  const [credit, debit, cards] = CARD_TAGS;
  const no = [
    ...(is(cards, "no") ? [[cards]] : []),
    ...(is(credit, "no") && is(debit, "no") ? [[credit, debit]] : []),
    ...(is("payment:cash", "only") ? [["payment:cash"]] : []),
  ];
  return [...CARD_TAGS.filter((key) => is(key, "yes")).map((key) => ({ keys: [key], value: "oui" })), ...no.map((keys) => ({ keys, value: "non" }))];
}

function namesOf(tags: Raw, main: string | null): OtherName[] {
  const names: OtherName[] = Object.keys(tags).flatMap((key) => {
    const lang = /^name:([a-z]{2,3})$/.exec(key)?.[1];
    return lang ? [{ lang, name: text(tags[key]) }] : [];
  });
  for (const key of ["official_name", "alt_name", "loc_name"]) {
    names.push(...text(tags[key]).split(";").map((name) => ({ lang: null, name: name.trim() })));
  }
  return names.filter(({ name }) => name && name !== main && !hasContact(name));
}

function altitudeOf(value: unknown): number | null {
  // « 1,214 » et « 1.214 » : un séparateur de milliers, pas 1 m.
  const written = text(value).replace(/^([1-4])[.,](\d{3})(?!\d)/, "$1$2");
  const metres = /^(\d{1,4}(?:[.,]\d+)?)\s*m?$/.exec(written)?.[1];
  const altitude = metres ? Math.round(Number(metres.replace(",", "."))) : null;
  return altitude !== null && altitude > 0 && altitude <= 4900 ? altitude : null;
}

export function readStructure({ element, countries, region }: Found, collectedOn: string): { structure: Structure; held: Held } | { rejected: string } {
  const tags = object(element.tags);
  const category = categoryOf(tags);
  const { lat, lon } = object(element.type === "node" ? element : element.center);
  if (!category) return { rejected: "autre nature" };
  if (tags.access === "private" || tags.access === "no") return { rejected: "accès privé ou interdit" };
  if (typeof lat !== "number" || typeof lon !== "number") return { rejected: "sans coordonnées" };
  if (!countries.length) return { rejected: NO_COUNTRY };

  const pastDay = (value: unknown) => (isDay(value) && value <= collectedOn ? value : null);
  const sourceDate = pastDay(text(element.timestamp).slice(0, 10));
  const checkedOn = (key: string) => pastDay(text(tags[`check_date:${key}`]) || text(tags.check_date));
  const claim = (field: ClaimField, { keys, value }: Stated): Claim => ({
    field, value, source: "osm", sourceDate, collectedOn,
    // La plus ancienne des dates ; aucune si une des balises n'en a pas.
    confirmedOn: keys.map(checkedOn).reduce((oldest, day) => (oldest && day ? (day < oldest ? day : oldest) : null)),
    author: null, level: "importe", validDays: null,
  });
  const contacts = readContacts(tags);
  // Une réponse déjà nettoyée porte le compte de ce qui en a été retiré.
  const removed = object(element.contactHeld);
  const held: Held = {
    telephone: contacts.held.telephone + (Number(removed.telephone) || 0),
    courriel: contacts.held.courriel + (Number(removed.courriel) || 0),
  };
  const stated = [
    ...contacts.kept.flatMap(({ field, key, values }) => values.map((value) => claim(field, { keys: [key], value }))),
    ...CLAIMS.flatMap(([field, keys, read]) => {
      const found = keys.map((key) => ({ key, value: text(tags[key]) ? read(text(tags[key])) : null })).find((entry) => entry.value);
      return found?.value ? [claim(field, { keys: [found.key], value: found.value })] : [];
    }),
    ...readCard(tags).map((reading) => claim("carte", reading)),
    ...SERVICES.flatMap((service) => readService(service, tags).map((reading) => claim(service.field, reading))),
  ];
  // Une même valeur lue plusieurs fois : une seule information, la confirmation la plus récente ; à égalité, la première.
  const latest = (one: Claim) => stated
    .filter((other) => other.field === one.field && other.value === one.value)
    .reduce((kept, other) => ((other.confirmedOn ?? "") > (kept.confirmedOn ?? "") ? other : kept));
  const claims = stated.filter((one) => one === latest(one));

  const ref = `${element.type}/${element.id}`;
  const references: Reference[] = [{ source: "osm", ref, url: `https://www.openstreetmap.org/${ref}`, sourceDate, collectedOn }];
  for (const number of new Set(text(tags["ref:refuges.info"]).split(";").map((part) => part.trim()))) {
    if (/^\d+$/.test(number)) {
      references.push({ source: "refuges.info", ref: number, url: `https://www.refuges.info/point/${number}`, sourceDate: null, collectedOn });
    }
  }

  const name = text(tags.name) && !hasContact(text(tags.name)) ? text(tags.name) : null;
  return {
    held,
    structure: {
      id: "", name, otherNames: namesOf(tags, name), category, lat, lng: lon, altitude: altitudeOf(tags.ele),
      countries, region, massif: null, references, claims, missingSince: null,
    },
  };
}
