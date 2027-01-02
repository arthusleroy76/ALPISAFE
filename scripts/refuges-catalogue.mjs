// Importe les refuges et abris des Alpes et des Pyrénées depuis OpenStreetMap (ODbL), par cases d'un degré,
// puis écrit `public/data/refuges/`, `docs/refuges/rapport-import.md` et `docs/refuges/a-relire.json`.
// Usage : node scripts/refuges-catalogue.mjs        (reprend là où le cache de build/refuges-cache/ s'est arrêté)
//         node scripts/refuges-catalogue.mjs --neuf (oublie le cache et relit tout : environ une demi-heure au moins)
//         node scripts/refuges-catalogue.mjs --cache (cache seul, sans réseau : une case absente arrête l'import)
// Après un changement des règles de lecture, importer d'abord avec --cache, puis seulement avec --neuf : sinon
// l'historique des fiches prendrait l'effet de nos règles pour un changement de la source.
// Des données plus anciennes que le catalogue publié sont refusées (réseau) ou arrêtent l'import (cache).
import { mkdirSync, readFileSync, renameSync, rmSync, writeFileSync } from "node:fs";
import { setTimeout as sleep } from "node:timers/promises";
import { fileURLToPath } from "node:url";
import { gzipSync } from "node:zlib";
import "./lib/ts-loader.mjs";

const { ZONES } = await import("@/features/refuges/logique/catalogue/cells");
const { SERVICE_FIELDS } = await import("@/features/refuges/logique/catalogue/claims");
const { buildCatalogue } = await import("@/features/refuges/logique/catalogue/build");
const { packPoints } = await import("@/features/refuges/logique/catalogue/points");
const { catalogueQuery, readResponse, withoutPersonalData } = await import("@/features/refuges/logique/catalogue/osm");
const { providers } = await import("@/shared/providers");
const { readDuplicateDecisions, readExclusions } = await import("./lib/decisions.ts");
const { dataLimits } = await import("@/features/refuges/logique/catalogue/freshness");
const { readCell, readOptions } = await import("./lib/overpass-cells.ts");
const { readMoved, readPrevious, replaceFolder } = await import("./lib/catalogue-files.ts");

const at = (path) => new URL(`../${path}`, import.meta.url);
const CACHE = "build/refuges-cache/";
const OUT = "public/data/refuges/";
const LAST_RESORT = "overpass-api.de";
const TIMEOUT_MS = 100_000;

const readJson = (url) => {
  try {
    return JSON.parse(readFileSync(url, "utf8"));
  } catch (error) {
    if (error.code === "ENOENT") return undefined;
    throw error;
  }
};
const log = (line) => console.log(`${new Date().toISOString().slice(11, 19)} ${line}`);

// Avant tout effacement : une faute de frappe ne doit ni vider le cache ni appeler le réseau.
let options;
try {
  options = readOptions(process.argv.slice(2));
} catch (error) {
  console.error(error.message);
  process.exit(2);
}
if (options.fresh) rmSync(at(CACHE), { recursive: true, force: true });
for (const dir of [CACHE, "public/data/", "docs/refuges/"]) mkdirSync(at(dir), { recursive: true });
const out = fileURLToPath(at(OUT)).replace(/\/$/, "");
// Lu avant tout appel réseau : un catalogue incomplet arrête l'import tout de suite.
const previous = readPrevious(out);
const previousMoved = readMoved(out);
const decisions = readDuplicateDecisions(readJson(at("docs/refuges/decisions-doublons.json")) ?? []);
const exclusions = readExclusions(readJson(at("docs/refuges/decisions-exclusions.json")) ?? [], decisions);
const writeWhole = (path, body) => {
  writeFileSync(at(`${path}.nouveau`), body);
  renameSync(at(`${path}.nouveau`), at(path));
};

const { url, fallbacks = [] } = providers.routes.osm;
const urls = [url, ...fallbacks];
const today = new Date().toISOString().slice(0, 10);

async function ask(instance, query) {
  try {
    const response = await fetch(instance, {
      method: "POST",
      headers: { "User-Agent": "AlpiSafe" },
      body: new URLSearchParams({ data: query }),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    const body = await response.text();
    try {
      return { status: response.status, data: JSON.parse(body) };
    } catch {
      return { status: response.status, data: null };
    }
  } catch {
    return { status: null };
  }
}

const limits = dataLimits(previous);
const read = [];
const unread = [];
for (const zone of ZONES) {
  for (const cell of zone.cells) {
    const parts = await readCell(cell, {
      instances: urls.filter((entry) => !entry.includes(LAST_RESORT)),
      last: urls.find((entry) => entry.includes(LAST_RESORT)) ?? urls.at(-1),
      ask,
      query: (bbox) => catalogueQuery(bbox, zone.countries),
      clean: withoutPersonalData,
      read: readResponse,
      notBefore: limits.get(cell),
      offline: options.offline,
      cache: {
        read: (key) => readJson(at(`${CACHE}${key}.json`)),
        write: (key, value) => writeFileSync(at(`${CACHE}${key}.json`), JSON.stringify(value)),
      },
      today,
      sleep,
      log,
    });
    if (parts) read.push({ cell, parts });
    else unread.push(cell);
    log(`${cell} ${parts ? "terminée" : "NON LUE"} (${read.length + unread.length}/${ZONES.flatMap((z) => z.cells).length})`);
  }
}

const { massifs } = readJson(at("src/features/meteo-avalanches/avalanches/donnees/bra-massifs.json"));
const catalogue = buildCatalogue({ read, unread, previous, previousMoved, contours: massifs, today, decisions, exclusions });

const { cellOf } = await import("@/features/refuges/logique/catalogue/cells");
const byCell = Map.groupBy(catalogue.structures, (structure) => cellOf(structure.lat, structure.lng));
const files = Object.fromEntries([...byCell].map(([cell, structures]) => [`${cell}.json`, `${JSON.stringify({ cell, structures })}\n`]));
const weights = Object.entries(files).map(([file, body]) => [file.replace(".json", ""), Buffer.byteLength(body)]);
const points = `${JSON.stringify(packPoints(catalogue.structures))}\n`;
replaceFolder(out, { ...files, "points.json": points, "index.json": `${JSON.stringify(catalogue.index)}\n` });

const brief = (s) => ({ name: s.name, category: s.category, ref: s.references[0].ref, lat: s.lat, lng: s.lng });
const review = catalogue.toReview.map(({ reason, published, distanceM, keptId, otherId, kept, other }) =>
  ({ reason, published, distanceM, kept: { id: keptId, ...brief(kept) }, other: { id: otherId, ...brief(other) } }));
const held = review.filter((entry) => !entry.published);
writeWhole("docs/refuges/a-relire.json", `[\n${review.map((entry) => JSON.stringify(entry)).join(",\n")}\n]\n`);

const tally = (values) => [...Map.groupBy(values, (v) => v)].map(([key, list]) => [key, list.length]).sort((a, b) => b[1] - a[1]);
const table = (header, rows) => [`| ${header.join(" | ")} |`, `|${header.map(() => "---").join("|")}|`, ...rows.map((row) => `| ${row.join(" | ")} |`)].join("\n");
const CATEGORIES = ["refuge", "cabane", "abri", "bivouac"];
const all = catalogue.structures;
const countries = Object.keys(catalogue.index.counts.byCountry).sort();
const missing = (label, has, among = all) => [label, among.filter((s) => !has(s)).length, among.length];
const claimed = (field) => (s) => s.claims.some((claim) => claim.field === field);
// Lits et capacité d'hiver : des nombres, seules les fiches sont comptées.
const NUMBERS = ["lits", "capaciteHiver"];
const READ_FIELDS = [...NUMBERS, "cuisine", "chiens", "especes", "carte", "nuitee", "fermeACle", "reservationPossible"];
const valuesOf = (s, field) => [...new Set(s.claims.filter((claim) => claim.field === field).map((claim) => claim.value))];
const readValues = READ_FIELDS.flatMap((field) => (NUMBERS.includes(field)
  ? [[field, "un nombre", all.filter(claimed(field)).length]]
  : tally(all.flatMap((s) => valuesOf(s, field))).map(([value, count]) => [field, value, count])));
const twoValues = READ_FIELDS.map((field) => [field, all.filter((s) => valuesOf(s, field).length > 1).length]).filter(([, count]) => count);
const ko = (bytes) => `${(bytes / 1024).toFixed(0)} Ko`;
const [biggestCell, biggest] = [...weights].sort((a, b) => b[1] - a[1])[0] ?? ["aucune", 0];
const { added, missing: gone, returned, retired, recorded } = catalogue.changes;
const placesOf = (s, field) => s.claims.filter((claim) => claim.source === "osm" && claim.field === field).map((claim) => claim.value);
const osmRefs = (s) => s.references.filter((r) => r.source === "osm").map((r) => r.ref);
const equalPlaces = all.filter((s) => s.category === "refuge").flatMap((s) => {
  const same = placesOf(s, "capaciteHiver").filter((value) => placesOf(s, "capacite").includes(value));
  return same.length ? [[s.name ?? "sans nom", osmRefs(s).join(", "), same.join(", ")]] : [];
}).sort((a, b) => a[0].localeCompare(b[0], "fr"));

writeWhole("docs/refuges/rapport-import.md", `# Catalogue des refuges et abris : rapport d'import du ${today}

Écrit par \`scripts/refuges-catalogue.mjs\`. Source : OpenStreetMap (ODbL), données du ${catalogue.index.dataDate}, lues à partir du ${catalogue.index.collectedOn}.

## Zones

${read.length + unread.length - catalogue.index.unread.length} cases lues sur ${read.length + unread.length}. Cases non lues (leur contenu n'est pas connu) : ${catalogue.index.unread.join(", ") || "aucune"}.
Les cases sont des rectangles : elles prennent aussi du relief hors des deux massifs (Jura, Forêt-Noire, Préalpes, plaines voisines).

## Comptes

${all.length} structures, dont ${catalogue.index.counts.missing} marquées absentes de la source. Une structure frontalière compte dans chacun de ses pays.
« bivouac » vient de la balise \`shelter_type=bivouac\` ou du nom (« Bivacco », « Biwak ») d'une cabane ou d'un abri. Une balise de refuge n'est jamais contredite par le nom.

${table(["Pays", ...CATEGORIES, "total"], countries.map((country) => {
  const list = all.filter((s) => s.countries.includes(country));
  return [country, ...CATEGORIES.map((c) => list.filter((s) => s.category === c).length), list.length];
}))}

${table(["", ...CATEGORIES, "total"], [["Toutes", ...CATEGORIES.map((c) => all.filter((s) => s.category === c).length), all.length]])}

## Champs manquants

${table(["Champ", "Manquant", "Sur"], [
  missing("Nom", (s) => s.name),
  missing("Altitude", (s) => s.altitude !== null),
  missing("Région", (s) => s.region),
  missing("Massif (France seulement)", (s) => s.massif, all.filter((s) => s.countries.includes("FR"))),
  missing("Période habituelle", claimed("periodeHabituelle")),
  missing("Capacité", claimed("capacite")),
  missing("Espace hiver (oui ou non)", claimed("espaceHiverExistant")),
  missing("Exploitant reconnu", claimed("exploitant")),
  ...SERVICE_FIELDS.map((field) => missing(`Service « ${field} » (oui ou non)`, claimed(field))),
  missing("Site", claimed("site")),
  missing("Numéro refuges.info", (s) => s.references.some((r) => r.source === "refuges.info"), all.filter((s) => s.countries.includes("FR"))),
  missing("check_date (aucune information confirmée)", (s) => s.claims.some((c) => c.confirmedOn)),
])}

## Valeurs lues

Fiches publiées portant chaque valeur. \`cuisine\`, \`nuitee=gratuite\` et \`fermeACle=non\` ne sont gardées que pour les cabanes, abris et bivouacs.

${table(["Champ", "Valeur", "Fiches"], readValues)}

Un champ qui porte deux valeurs différentes est compté dans chacune ; la fiche dit alors que la source se contredit.

${table(["Champ à deux valeurs", "Fiches"], twoValues)}

## Téléphones et e-mails des refuges

Publiés : numéros fixes et adresses au nom d'une fonction ou du lieu, sur les seules fiches « refuge ». Retenus : tout le reste (mobile, indicatif absent ou inconnu, adresse nominative), compté sur les objets lus, jamais recopié.

${table(["Contact", "Publiés", "Retenus"], [["Téléphone", catalogue.contacts.telephone.published, catalogue.contacts.telephone.held], ["E-mail", catalogue.contacts.courriel.published, catalogue.contacts.courriel.held]])}

## Nombres retenus pour vérification

Quand une capacité du local d'hiver lue dans OpenStreetMap dépasse la capacité lue dans OpenStreetMap pour la même fiche, aucun des deux nombres n'est publié : la source se contredit et rien ne dit lequel est faux. Le reste de la fiche est gardé.

${catalogue.withheld.length ? table(["Fiche", "Objet OpenStreetMap", "Capacité", "Capacité du local d'hiver"], catalogue.withheld.map((entry) =>
  [`${entry.id} ${entry.name ?? "sans nom"}`, entry.refs.join(", "), entry.capacite.join(", "), entry.capaciteHiver.join(", ")])) : "Aucune fiche."}

Fiches de nature « refuge » dont la capacité du local d'hiver égale la capacité : ${equalPlaces.length}. Rien n'est retiré. Une telle égalité est plausible pour une cabane ouverte toute l'année sans gardien, à vérifier à la source pour un refuge gardé en saison.

${table(["Nom", "Objet OpenStreetMap", "Nombre"], equalPlaces)}

## Doublons

${table(["Fusions automatiques", "Nombre"], tally(catalogue.merges.map((m) => m.reason)))}

Hors décisions relues à la main (ci-dessous), une structure n'est écartée que si l'autre de la paire est de même nature, sans local d'hiver d'un seul côté, et de même nom (300 m au plus) ou, à moins de 50 m, avec un nom manquant. La fiche déjà publiée reste.

Paires à relire (\`a-relire.json\`) : ${review.length}. Structures écartées du catalogue : ${held.length}. Paires publiées toutes les deux : ${review.length - held.length}.

${table(["Motif", "Nombre"], tally(review.map((r) => `${r.reason}${r.published ? " (les deux publiées)" : " (une écartée)"}`)))}

## Décisions relues à la main

\`decisions-doublons.json\` : ${decisions.length} décisions. « meme » fusionne sur la base de \`garder\`, « annexe » laisse \`autre\` hors du catalogue, « distincts » publie les deux sans doute entre elles. « meme » et « annexe » restent sans effet quand les deux objets sont à plus de 500 m.

${table(["Décision", "Au fichier", "Appliquées", "Objets à plus de 500 m", "Sans objet"], ["meme", "annexe", "distincts"].map((kind) =>
  [kind, ...[decisions, catalogue.decisions.applied, catalogue.decisions.moved, catalogue.decisions.gone].map((list) => list.filter((d) => d.decision === kind).length)]))}
${[["Objets à plus de 500 m", catalogue.decisions.moved], ["Sans objet (un des deux n'est plus lu)", catalogue.decisions.gone]].filter(([, list]) => list.length)
  .map(([label, list]) => `\n${label} : ${list.map((d) => `${d.decision} ${d.garder} ${d.autre}`).join(", ")}.`).join("")}

## Exclusions relues à la main

\`decisions-exclusions.json\` : ${exclusions.length} objets OpenStreetMap gardés hors du catalogue, chacun avec sa raison et sa preuve (écrites dans le fichier). Un objet écarté est rejeté avant les doublons ; sa fiche déjà publiée est retirée, pas marquée absente de la source. Pour en ajouter un, écrire une ligne \`ref\`, \`nom\`, \`raison\`, \`preuve\`, puis relancer les deux imports ; une référence citée aussi dans \`decisions-doublons.json\` arrête l'import.
${[["Écartés", catalogue.exclusions.applied], ["Sans objet (l'objet n'est plus lu dans la source)", catalogue.exclusions.gone]].filter(([, list]) => list.length)
  .map(([label, list]) => `\n${label} (${list.length}) :\n\n${table(["Objet", "Nom", "Raison"], list.map((e) => [e.ref, e.nom, e.raison]))}`).join("\n")}

## Anciennes adresses

${Object.keys(catalogue.index.moved).length} identifiants retirés mènent à la fiche qui les réunit (\`moved\` dans \`index.json\`). À chaque import, un identifiant retiré dont une référence OpenStreetMap est portée par une autre fiche y entre ; il en sort si cette fiche n'existe plus ou s'il est republié. Sans fiche qui porte sa référence (objet écarté ou annexe), aucune entrée.

## Rejets

${table(["Motif", "Nombre"], tally(catalogue.rejected.map((r) => r.reason)))}

## Depuis l'import précédent

${previous.length ? `Ajouts : ${added.length}. Disparues de la source : ${gone.length}. Revenues : ${returned.length}. Fondues ou écartées : ${retired.length}.` : "Premier import : rien à comparer."}
${[["Disparues", gone], ["Fondues ou écartées", retired]].filter(([, ids]) => ids.length).map(([label, ids]) => `\n${label} : ${ids.join(", ")}.`).join("")}

## Changements enregistrés

${recorded.length ? `Valeurs que la source a remplacées depuis l'import précédent, à relire avant de publier. Un nouveau passage sur les mêmes données ne les redit pas ici ; elles restent sur les fiches.

${table(["Champ", "Changements"], tally(recorded.map((change) => change.field)))}

${table(["Fiche", "Champ", "Avant", "Après"], recorded.map((change) =>
  [`${change.id} ${change.name ?? "sans nom"}`, change.field, change.from.join(" ; "), change.to.join(" ; ")].map((cell) => cell.replaceAll("|", "\\|"))))}` : "Aucun."}

## Poids

${weights.length} fichiers de cases, ${ko(weights.reduce((sum, [, bytes]) => sum + bytes, 0))} au total ; la plus grosse, ${biggestCell}, ${ko(biggest)}.
\`points.json\` (carte et recherche) : ${ko(Buffer.byteLength(points))}, ${ko(gzipSync(points).length)} compressé (gzip).
`);

log(`${all.length} structures, ${review.length} paires à relire dont ${held.length} écartées, ${catalogue.rejected.length} rejets, non lues : ${catalogue.index.unread.join(", ") || "aucune"}`);
