/**
 * Lecture d'une case d'Overpass : instances dans l'ordre, pause après un refus, découpage en quatre quand la
 * demande est trop lourde, refus des données plus anciennes que la limite. Le réseau et le disque sont donnés par
 * l'appelant.
 */
export type Bbox = [number, number, number, number];
/** `status: null` : pas de réponse dans le délai, ou connexion coupée. */
export type Answer = { status: number | null; data?: unknown };
export type Saved = { collectedOn: string; instance: string; data: unknown };
export type Cache = { read: (key: string) => unknown; write: (key: string, value: unknown) => void };

type Options = {
  instances: string[];
  /** Instance de dernier recours. */
  last: string;
  ask: (instance: string, query: string) => Promise<Answer>;
  query: (bbox: Bbox) => string;
  clean: (data: unknown) => unknown;
  /** `null` : réponse illisible. */
  read: (data: unknown) => { dataDate: string | null } | null;
  /** Date des données la plus ancienne acceptée pour la case et ses quarts (`dataLimits`). */
  notBefore?: string;
  /** Aucun appel au réseau : tout doit être dans le cache. */
  offline?: boolean;
  cache: Cache;
  today: string;
  sleep: (ms: number) => Promise<void>;
  log: (line: string) => void;
};

const ROUNDS = 3;
/** Deux découpages : des quarts de 0,25 degré au plus petit. */
const MAX_DEPTH = 2;
const PAUSE_MS = 2_000;
const REFUSED_PAUSE_MS = 30_000;
const ROUND_PAUSE_MS = 60_000;

const boxOfCell = (cell: string): Bbox => {
  const [, ns, lat, ew, lng] = /^([NS])(\d{2})([EW])(\d{3})$/.exec(cell)!;
  const [south, west] = [(ns === "S" ? -1 : 1) * Number(lat), (ew === "W" ? -1 : 1) * Number(lng)];
  return [west, south, west + 1, south + 1];
};

const quarters = ([west, south, east, north]: Bbox): Bbox[] => {
  const [x, y] = [(west + east) / 2, (south + north) / 2];
  return [[west, south, x, y], [x, south, east, y], [west, y, x, north], [x, y, east, north]];
};

const USAGE = "Usage : node scripts/refuges-catalogue.mjs [--neuf | --cache]";

export function readOptions(args: string[]) {
  const unknown = args.find((arg) => arg !== "--neuf" && arg !== "--cache");
  if (unknown) throw new Error(`Option inconnue : ${unknown}\n${USAGE}`);
  const [fresh, offline] = [args.includes("--neuf"), args.includes("--cache")];
  if (fresh && offline) throw new Error(`--neuf et --cache s'excluent.\n${USAGE}`);
  return { fresh, offline };
}

/** `null` : la case n'a pas pu être lue en entier. */
export function readCell(cell: string, options: Options): Promise<Saved[] | null> {
  return readBox(cell, boxOfCell(cell), 0, options);
}

async function readBox(key: string, bbox: Bbox, depth: number, options: Options): Promise<Saved[] | null> {
  const { instances, last, ask, query, clean, read, notBefore, offline, cache, today, sleep, log } = options;
  const tooOld = (dataDate: string | null) => notBefore !== undefined && (dataDate === null || dataDate < notBefore);
  const ages = (dataDate: string | null) => `données du ${dataDate ?? "jour inconnu"}, plus anciennes que le catalogue publié (${notBefore})`;
  const known = cache.read(key) as Saved | { split: true } | undefined;
  if (known && !("split" in known)) {
    const dataDate = read(known.data)?.dataDate ?? null;
    if (tooOld(dataDate)) throw new Error(`Case ${key} du cache : ${ages(dataDate)}. Relance avec --neuf pour relire chez OpenStreetMap.`);
    return [known];
  }
  if (!known) {
    if (offline) throw new Error(`Case ${key} absente du cache : relance sans --cache pour la lire chez OpenStreetMap.`);
    let tooHeavy = false;
    for (let round = 0; round < ROUNDS && !tooHeavy; round++) {
      if (round) await sleep(ROUND_PAUSE_MS * round);
      const lastResort = round === ROUNDS - 1 || depth === MAX_DEPTH;
      let judged = false;
      for (const instance of lastResort ? [...instances, last] : instances) {
        const started = Date.now();
        const { status, data } = await ask(instance, query(bbox));
        const answer = status === 200 ? read(data) : null;
        const stale = answer !== null && tooOld(answer.dataDate);
        const outcome = stale ? `refusé, ${ages(answer.dataDate)}` : answer ? "lu" : `échec ${status ?? "sans réponse"}`;
        log(`${key} ${new URL(instance, "https://local").host} ${outcome} en ${Math.round((Date.now() - started) / 1000)} s`);
        if (answer && !stale) {
          const saved = { collectedOn: today, instance, data: clean(data) };
          cache.write(key, saved);
          await sleep(PAUSE_MS);
          return [saved];
        }
        // Seule la première instance qui n'est pas en retard dit si la demande est trop lourde : un secours saturé ne le dit pas.
        if (!stale) {
          if (!judged && (status === null || status === 504 || status === 200)) tooHeavy = depth < MAX_DEPTH;
          judged = true;
        }
        await sleep(status === 429 || status === 504 ? REFUSED_PAUSE_MS : PAUSE_MS);
      }
    }
    if (!tooHeavy) return null;
    cache.write(key, { split: true });
  }
  const parts: (Saved[] | null)[] = [];
  for (const [n, box] of quarters(bbox).entries()) parts.push(await readBox(`${key}-${n}`, box, depth + 1, options));
  return parts.every((part) => part !== null) ? parts.flat() : null;
}
