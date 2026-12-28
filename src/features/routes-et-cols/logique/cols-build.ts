/**
 * Préparation du fichier des restrictions saisonnières, lancée par `scripts/cols-osm.mjs` seulement : ce module
 * n'est pas envoyé au navigateur.
 */
import { zonesAt, type Boundaries } from "@/features/preparation-sorties/logique/sortie/zones-at";
import { COLS_TILES, distanceM, type LatLng } from "@/features/routes-et-cols/logique/events";
import { MONTH_NAMES, onlyFrance, roadNames, type ColsFile, type Declaration, type Packed } from "@/features/routes-et-cols/logique/osm-cols";
import { number, object, text } from "@/shared/validation/read";

export const TILES = COLS_TILES;

const MODES = ["access", "motor_vehicle", "vehicle", "motorcar"];
/** Clés dont seule la valeur `no` compte : route déclarée non déneigée. */
const UNPLOUGHED = ["winter_service", "snowplowing"];
const KEYS = [...MODES.map((mode) => `${mode}:conditional`), ...MODES.map((mode) => `${mode}:winter`), "seasonal", ...UNPLOUGHED];
/** Une condition de poids seule n'est pas saisonnière. */
const SEASONAL = new RegExp(`winter|summer|snow|season|\\b(${MONTH_NAMES.join("|")})\\b`, "i");
/** Une année : fermeture ponctuelle ou travaux, pas une condition qui revient. */
const DATED = /\b(19|20)\d\d\b/;
const HOURS = /\d{1,2}:\d{2}\s*-\s*\d{1,2}:\d{2}/;
const WEEKDAYS = /\b(Mo|Tu|We|Th|Fr|Sa|Su|PH|SH)\b/;
/** Toute la journée et toute la semaine : ce n'est pas un horaire. */
const ALWAYS = /00:00\s*-\s*24:00|Mo-Su/g;

/** Vrai si une des règles de la valeur revient chaque année, sans horaire ni jours de la semaine. */
const recurs = (value: string) =>
  value.split(";").some((rule) => {
    const rest = rule.replace(ALWAYS, "");
    return SEASONAL.test(rule) && !DATED.test(rule) && !HOURS.test(rest) && !WEEKDAYS.test(rest);
  });

/** Tronçons d'une même route réunis : au-delà de cet écart, c'est une autre entrée. */
const GROUP_M = 4000;

/**
 * Les filtres de clé sont appliqués à l'ensemble des routes déjà sélectionnées : un balayage par clé dépasse le temps
 * accordé. La réponse liste les tronçons avec leur centre, puis chaque col suivi des identifiants de ses tronçons voisins.
 */
export function tileQuery(box: (typeof TILES)[number]) {
  const tagged = (set: string) => KEYS.map((key) => `${set}["${key}"${UNPLOUGHED.includes(key) ? '="no"' : ""}];`).join("");
  return `[out:json][timeout:300][bbox:${box.join(",")}];way["highway"~"^(trunk|primary|secondary|tertiary|unclassified)$"]->.r;(${tagged("way.r")})->.w;.w out tags center;node["mountain_pass"="yes"]->.m;node.m(w.r)->.on;(node.on(around.w:1500);${tagged("node.m")})->.p;foreach.p->.one(.one out;way.w(around.one:1500);out ids;);`;
}

function isSeasonal({ key, value }: Declaration) {
  if (key.endsWith(":conditional")) return recurs(value);
  if (UNPLOUGHED.includes(key)) return value === "no";
  return value !== (key === "seasonal" ? "no" : "yes");
}

const declarations = (tags: Record<string, unknown>) =>
  KEYS.flatMap((key) => (text(tags[key]) ? [{ key, value: text(tags[key]) }] : [])).filter(isSeasonal);

const unique = (list: Declaration[]): [string, string][] =>
  [...new Map(list.map(({ key, value }) => [`${key}=${value}`, [key, value] as [string, string]])).values()];

type Way = { id: number; point: LatLng; road: string; ref: string; declarations: Declaration[] };
type Pass = { id: number; point: LatLng; name: string | null; ele: string | null; own: Declaration[]; ways: Set<number> };

const position = (node: Record<string, unknown>): LatLng | null => {
  const lat = number(node.lat);
  const lng = number(node.lon);
  return lat === null || lng === null ? null : { lat, lng };
};

/** Le premier tronçon et le plus éloigné de lui : la distance au départ ne part pas d'un seul bout. */
function ends(ways: Way[]) {
  const [first] = ways;
  const far = ways.reduce((best, way) => (distanceM(first.point, way.point) > distanceM(first.point, best.point) ? way : best));
  return far === first || distanceM(first.point, far.point) < 500 ? [first.point] : [first.point, far.point];
}

function groups(ways: Way[]) {
  const all: Way[][] = [];
  for (const way of [...ways].sort((a, b) => a.id - b.id)) {
    const key = (one: Way) => `${one.ref}|${JSON.stringify(unique(one.declarations))}`;
    const near = way.ref && all.find(([seed]) => key(seed) === key(way) && distanceM(seed.point, way.point) <= GROUP_M);
    if (near) near.push(way);
    else all.push([way]);
  }
  return all;
}

/**
 * `dataDate` de chaque réponse : la plus ancienne est gardée. `null` si une réponse est illisible ou coupée.
 */
export function buildCols(responses: unknown[], boundaries: Boundaries, prepared: string): ColsFile | null {
  const ways = new Map<number, Way>();
  const passes = new Map<number, Pass>();
  const dates: string[] = [];
  for (const response of responses) {
    const { elements, osm3s, remark } = object(response);
    const date = text(object(osm3s).timestamp_osm_base);
    if (!Array.isArray(elements) || text(remark) || !date) return null;
    dates.push(date);
    let pass: Pass | undefined;
    for (const raw of elements) {
      const element = object(raw);
      const id = number(element.id);
      if (id === null) continue;
      const tags = object(element.tags);
      if (element.type === "node") {
        const point = position(element);
        pass = point ? passes.get(id) ?? { id, point, name: text(tags.name) || null, ele: text(tags.ele) || null, own: declarations(tags), ways: new Set() } : undefined;
        if (pass) passes.set(id, pass);
      } else if (element.tags === undefined) {
        pass?.ways.add(id);
      } else {
        const point = position(object(element.center));
        const declared = declarations(tags);
        const ref = text(tags.ref);
        const name = text(tags.name);
        if (point && declared.length) ways.set(id, { id, point, road: [ref, name].filter(Boolean).join(" "), ref: ref || name, declarations: declared });
      }
    }
  }

  const entry = (id: string, pass: string | null, ele: string | null, members: Way[], own: Declaration[], points: LatLng[]): Packed[] => {
    const declared = unique([...own, ...members.flatMap((way) => way.declarations)]);
    if (!declared.length || points.every((point) => onlyFrance(zonesAt(boundaries, point)))) return [];
    const rounded = points.map(({ lat, lng }): [number, number] => [Number(lat.toFixed(4)), Number(lng.toFixed(4))]);
    // Col sans mention propre : ce qui est affiché vient d'une route voisine.
    const nearby = pass !== null && own.length === 0;
    const row: Packed = [id, pass, ele, roadNames(members.flatMap((way) => way.road || [])), declared, rounded];
    if (nearby) row.push(1);
    return [row];
  };

  const onPass = new Set<number>();
  const entries = [...passes.values()].flatMap((pass) => {
    const members = [...pass.ways].flatMap((id) => ways.get(id) ?? []);
    for (const way of members) onPass.add(way.id);
    return entry(`n${pass.id}`, pass.name ?? "Col sans nom", pass.ele, members, pass.own, [pass.point]);
  });
  for (const members of groups([...ways.values()].filter((way) => !onPass.has(way.id)))) {
    entries.push(...entry(`w${members[0].id}`, null, null, members, [], ends(members)));
  }
  return { osm: dates.sort()[0], prepared, entries };
}
