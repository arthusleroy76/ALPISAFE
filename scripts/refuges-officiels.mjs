// Lit ce que quatre organismes publics disent des refuges et abris, relie chaque fiche à une structure du catalogue
// seulement sans ambiguïté, puis écrit `public/data/refuges-officiels/`, `docs/refuges/rapport-officiel.md`
// et `docs/refuges/officiel-a-relire.json`. Le catalogue (`public/data/refuges/`, ODbL) est lu, jamais modifié.
// Usage : node scripts/refuges-officiels.mjs        (relit le cache de build/refuges-officiels/)
//         node scripts/refuges-officiels.mjs --neuf (oublie le cache et retélécharge)
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, renameSync, rmSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { DatabaseSync } from "node:sqlite";
import "./lib/ts-loader.mjs";

const { cellOf } = await import("@/features/refuges/logique/catalogue/cells");
const { OFFICIAL_SOURCES, linkOfficial } = await import("@/features/refuges/logique/catalogue/officiel");
const { readIgn, readSwiss, readTrente, readVeneto } = await import("@/features/refuges/logique/catalogue/officiel-lecture");
const { readPrevious, replaceFolder } = await import("./lib/catalogue-files.ts");
const { readOfficialDecisions } = await import("./lib/decisions.ts");

const at = (path) => fileURLToPath(new URL(`../${path}`, import.meta.url));
const CACHE = at("build/refuges-officiels");
const OUT = at("public/data/refuges-officiels");
const TIMEOUT_MS = 120_000;
const IGN_PAGE = 1000;

const IGN_WFS = `https://data.geopf.fr/wfs/ows?${new URLSearchParams({
  SERVICE: "WFS", VERSION: "2.0.0", REQUEST: "GetFeature", TYPENAMES: "BDTOPO_V3:zone_d_activite_ou_d_interet",
  CQL_FILTER: "nature IN ('Refuge','Abri de montagne')", OUTPUTFORMAT: "application/json", SRSNAME: "EPSG:4326", SORTBY: "cleabs", COUNT: String(IGN_PAGE),
})}`;
const IGN_DATASET = "https://www.data.gouv.fr/api/1/datasets/bd-topo-r/";
const TRENTE_ZIP = "https://siatservices.provincia.tn.it/idt/vector/p_TN_8ccc0bfb-ec39-4b5e-8af3-625c2c3b47cd.zip";
const VENETO_WFS = `https://idt2-geoserver.regione.veneto.it/geoserver/wfs?${new URLSearchParams({
  SERVICE: "WFS", VERSION: "2.0.0", REQUEST: "GetFeature", TYPENAMES: "rv:c1013183_bivcas", OUTPUTFORMAT: "application/json", SRSNAME: "EPSG:4326",
})}`;
const VENETO_METADATA = "https://idt2.regione.veneto.it/geoportal/rest/document?id=r_veneto:c1013183_bivcas";
const SWISS_ITEMS = "https://data.geo.admin.ch/api/stac/v1/collections/ch.swisstopo.unterkuenfte-winter/items";
const SWISS_GPKG = "https://data.geo.admin.ch/ch.swisstopo.unterkuenfte-winter/unterkuenfte-winter/unterkuenfte-winter_2056.gpkg";

if (process.argv.includes("--neuf")) rmSync(CACHE, { recursive: true, force: true });
mkdirSync(CACHE, { recursive: true });

/** Jour de téléchargement de chaque fichier : relire le cache redonne les mêmes fichiers. */
const stampFile = `${CACHE}/collecte.json`;
const stamps = existsSync(stampFile) ? JSON.parse(readFileSync(stampFile, "utf8")) : {};

/** Le fichier n'est gardé que si `check` l'accepte : une page d'erreur ne doit pas rester en cache. */
async function download(name, url, check = () => true) {
  const path = `${CACHE}/${name}`;
  if (!existsSync(path) || !stamps[name]) {
    const response = await fetch(url, { headers: { "User-Agent": "AlpiSafe" }, signal: AbortSignal.timeout(TIMEOUT_MS) });
    if (!response.ok) throw new Error(`${name} : réponse ${response.status}`);
    const body = Buffer.from(await response.arrayBuffer());
    check(body);
    writeFileSync(`${path}.part`, body);
    renameSync(`${path}.part`, path);
    stamps[name] = new Date().toISOString().slice(0, 10);
    writeFileSync(stampFile, JSON.stringify(stamps));
  }
  return { path, body: readFileSync(path), day: stamps[name] };
}
const json = (body) => JSON.parse(body.toString("utf8"));
const found = (value, what) => {
  if (!value) throw new Error(`${what} introuvable`);
  return value;
};

async function ign() {
  const date = found(json((await download("ign-jeu.json", IGN_DATASET, json)).body).last_update?.slice(0, 10), "date de la BD TOPO");
  const records = [];
  let page;
  let count = 0;
  let collectedOn;
  do {
    const file = await download(`ign-${count}.json`, `${IGN_WFS}&STARTINDEX=${count}`, json);
    page = json(file.body);
    collectedOn = file.day;
    records.push(...readIgn(page, date));
    count += page.features.length;
  } while (page.features.length === IGN_PAGE);
  if (count !== page.numberMatched) throw new Error(`IGN : ${count} objets lus sur ${page.numberMatched}`);
  return { records, dataDate: date, collectedOn };
}

async function trente() {
  const zip = await download("trente.zip", TRENTE_ZIP);
  const names = execFileSync("unzip", ["-Z1", zip.path], { encoding: "utf8" }).split("\n");
  const entry = (extension) => execFileSync("unzip", ["-p", zip.path, found(names.find((n) => n.endsWith(extension)), extension)]);
  const records = readTrente(entry(".shp"), entry(".dbf"));
  return { records, dataDate: records.map((r) => r.date).sort().at(-1), collectedOn: zip.day };
}

async function venetie() {
  const metadata = (await download("venetie-fiche.xml", VENETO_METADATA)).body.toString("utf8");
  // La date de création des données, pas celle de la fiche qui les décrit.
  const date = found([...metadata.matchAll(/<gmd:CI_Date>([\s\S]*?)<\/gmd:CI_Date>/g)]
    .find(([, block]) => block.includes('codeListValue="creation"'))?.[1].match(/\d{4}-\d{2}-\d{2}/)?.[0], "date des données de la Vénétie");
  const file = await download("venetie.json", VENETO_WFS, json);
  return { records: readVeneto(json(file.body), date), dataDate: date, collectedOn: file.day };
}

async function swisstopo() {
  const date = found(json((await download("swisstopo-jeu.json", SWISS_ITEMS, json)).body).features?.[0]?.properties?.datetime?.slice(0, 10), "date de swisstopo");
  const file = await download("swisstopo.gpkg", SWISS_GPKG);
  const database = new DatabaseSync(file.path, { readOnly: true });
  const rows = database.prepare("SELECT name, accom_uuid, url_sac_fr, geom FROM accomodation_winter_2056 ORDER BY fid").all();
  database.close();
  return { records: readSwiss(rows, date), dataDate: date, collectedOn: file.day };
}

const structures = readPrevious(at("public/data/refuges"));
if (!structures.length) throw new Error("Catalogue absent : lance d'abord scripts/refuges-catalogue.mjs.");
const catalogueCells = new Set(structures.map((s) => cellOf(s.lat, s.lng)));
const byId = new Map(structures.map((s) => [s.id, s]));
const decisionsFile = at("docs/refuges/decisions-officiel.json");
const decisions = readOfficialDecisions(existsSync(decisionsFile) ? JSON.parse(readFileSync(decisionsFile, "utf8")) : []);

// Tout est lu avant la moindre écriture : une source en échec arrête l'import sans rien écraser.
const read = { ign: await ign(), trente: await trente(), venetie: await venetie(), swisstopo: await swisstopo() };
for (const [id, { records }] of Object.entries(read)) if (!records.length) throw new Error(`${id} : aucune fiche lue`);

const { links, review, none, unnamed, dismissed, decided, gone } = linkOfficial(Object.values(read).flatMap((source) => source.records), structures, decisions);

const order = Object.keys(OFFICIAL_SOURCES);
const byCell = Map.groupBy(links, (link) => cellOf(byId.get(link.structureId).lat, byId.get(link.structureId).lng));
const files = Object.fromEntries([...byCell].sort(([a], [b]) => a.localeCompare(b)).map(([cell, list]) => {
  const sorted = [...list].sort((a, b) => a.structureId.localeCompare(b.structureId) || order.indexOf(a.record.source) - order.indexOf(b.record.source));
  const entries = [...Map.groupBy(sorted, (link) => link.structureId)].map(([id, mine]) => [id, mine.map(({ record, distanceM }) => ({ ...record, lat: undefined, lng: undefined, distanceM }))]);
  return [`${cell}.json`, `${JSON.stringify({ cell, structures: Object.fromEntries(entries) })}\n`];
}));
const bbox = (records) => [Math.min(...records.map((r) => r.lng)), Math.min(...records.map((r) => r.lat)), Math.max(...records.map((r) => r.lng)), Math.max(...records.map((r) => r.lat))]
  .map((value) => Math.round(value * 1e4) / 1e4);
const index = {
  sources: order.map((id) => ({
    id, ...OFFICIAL_SOURCES[id], dataDate: read[id].dataDate, collectedOn: read[id].collectedOn,
    read: read[id].records.length, linked: links.filter((link) => link.record.source === id).length, bbox: bbox(read[id].records),
  })),
  cells: Object.keys(files).map((file) => file.replace(".json", "")),
};
const indexBody = `${JSON.stringify(index)}\n`;
replaceFolder(OUT, { ...files, "index.json": indexBody });

const writeWhole = (path, body) => {
  writeFileSync(at(`${path}.nouveau`), body);
  renameSync(at(`${path}.nouveau`), at(path));
};
const inCells = (record) => catalogueCells.has(cellOf(record.lat, record.lng));
const place = ({ source, ref, name, nature, lat, lng }) => ({ source, ref, name, nature, lat: Math.round(lat * 1e5) / 1e5, lng: Math.round(lng * 1e5) / 1e5 });
const entries = [
  ...review.map(({ record, reason, candidates }) => ({ reason, ...place(record), candidates })),
  ...none.filter(inCells).map((record) => ({ reason: "aucune structure à moins de 300 m", ...place(record), candidates: [] })),
].sort((a, b) => order.indexOf(a.source) - order.indexOf(b.source) || a.ref.localeCompare(b.ref));
writeWhole("docs/refuges/officiel-a-relire.json", `[\n${entries.map((entry) => JSON.stringify(entry)).join(",\n")}\n]\n`);

const table = (header, rows) => [`| ${header.join(" | ")} |`, `|${header.map(() => "---").join("|")}|`, ...rows.map((row) => `| ${row.join(" | ")} |`)].join("\n");
const count = (list, id) => list.filter((entry) => (entry.record ?? entry).source === id).length;
const inCellsOf = (list, id) => list.filter((record) => record.source === id && inCells(record)).length;
const gaps = links.flatMap(({ record, structureId }) => {
  const { name, altitude } = byId.get(structureId);
  return record.altitude !== null && altitude !== null && Math.abs(record.altitude - altitude) > 50
    ? [[record.source, record.name, record.altitude, name ?? "(sans nom)", altitude, structureId]] : [];
}).sort((a, b) => a[0].localeCompare(b[0]) || a[5].localeCompare(b[5]));
const ko = (bytes) => `${(bytes / 1024).toFixed(1)} Ko`;
const weights = Object.values(files).map((body) => Buffer.byteLength(body));
const reasons = [...Map.groupBy(review, (entry) => entry.reason)].map(([reason, list]) => [reason, list.length]).sort((a, b) => b[1] - a[1]);

writeWhole("docs/refuges/rapport-officiel.md", `# Organismes publics et catalogue des refuges : rapport d'import

Écrit par \`scripts/refuges-officiels.mjs\`. Le catalogue OpenStreetMap n'est pas modifié : ces données forment une base à part, dans \`public/data/refuges-officiels/\`, reliée par identifiant.

## Par source

${table(["Source", "Licence", "Données du", "Téléchargé le", "Lues", "Dans nos cases", "Reliées", "À relire", "Nommées sans structure à 300 m (dans nos cases)", "Sans nom (dans nos cases)"],
  order.map((id) => [OFFICIAL_SOURCES[id].name, OFFICIAL_SOURCES[id].licence, read[id].dataDate, read[id].collectedOn, read[id].records.length,
    inCellsOf(read[id].records, id), count(links, id), count(review, id), inCellsOf(none, id), inCellsOf(unnamed, id)]))}

## Règle

Reliée si une seule structure convient et n'est réclamée que par une fiche de la même source : même nom distinctif à 150 m au plus, ou nom inclus dans l'autre (un mot commun de 4 lettres au moins) à 50 m au plus ; jamais entre un bivouac et un refuge, un refuge gardé et un abri, un local d'hiver ou une annexe et le refuge. Une fiche sans nom n'est jamais reliée par la règle. Une décision relue à la main passe avant elle.

## Décisions relues à la main

\`decisions-officiel.json\` : ${decisions.length} décisions. Une structure désignée est reliée malgré le nom ou la nature, à 300 m au plus, et aucune autre fiche de la même source ne peut la réclamer ; « jamais reliée » retire la fiche de la liste à relire.

${table(["Source", "Au fichier", "Reliées par décision", "Jamais reliées", "Sans objet"], order.map((id) => [OFFICIAL_SOURCES[id].name,
  decisions.filter((d) => d.source === id).length, decided.filter((d) => d.source === id && d.structure !== null).length,
  count(dismissed, id), gone.filter((d) => d.source === id).length]))}
${gone.length ? `\nSans objet (fiche ou structure disparue) : ${gone.map((d) => `${d.source} ${d.ref}`).join(", ")}.\n` : ""}
## À relire (\`officiel-a-relire.json\`)

${table(["Motif", "Nombre"], reasons)}

## Altitudes qui diffèrent de plus de 50 m (${gaps.length})

Aucune n'est corrigée : la fiche montre les deux.

${gaps.length ? table(["Source", "Nom de la source", "Altitude", "Nom au catalogue", "Altitude", "Identifiant"], gaps) : "Aucune."}

## Poids

${weights.length} fichiers de cases, ${ko(weights.reduce((sum, bytes) => sum + bytes, 0))} au total ; la plus grosse, ${ko(Math.max(0, ...weights))}. \`index.json\` : ${ko(Buffer.byteLength(indexBody))}. Une fiche ouverte charge l'index et au plus une case.
`);

for (const id of order) console.log(`${id} : ${read[id].records.length} lues, ${count(links, id)} reliées, ${count(review, id)} à relire`);
