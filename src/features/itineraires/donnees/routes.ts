import type { RouteActivity, RouteDetails, RouteSummary } from "@/features/itineraires/logique/c2c";
import { areaAround, type Bbox } from "@/shared/geo/geo";
import { osmSearches, parseOverpassList, parseOverpassRoute } from "@/features/itineraires/logique/osm";
import { navarreSummaries, officialKeyOf, officialTouched, OFFICIAL, parseNavarre, type OfficialKey } from "@/features/itineraires/logique/official";
import { MAX_PER_SOURCE, routesNear, type NearRoute } from "@/features/itineraires/logique/routes";
import { providers as configured, type Providers } from "@/shared/providers";

type Source = "c2c" | "osm" | "ch";
/** `copies` : tracés OpenStreetMap recopiés de camptocamp, masqués ; `swissCut` : la liste officielle dépasse le plafond ; `waysCut` : des chemins seuls manquent à la liste ; `unloaded` : la recherche n’a pas pu se charger, rien n’est parti. */
export type RoutesList = { routes: NearRoute[]; missing: Source[]; busy: Source[]; askedAt: number; asked: Source[]; copies: number; swissCut: number; waysCut: boolean; unloaded?: true; officialAsked?: string[]; officialFailed?: string[]; pending?: string[]; late?: number; notes?: string[] };
export type RouteSheet = { status: "ok"; route: RouteDetails & { cut?: boolean; gaps?: boolean } } | { status: "failed" | "busy" };
/** Itinéraires camptocamp cherchés par leur nom. */
export type RouteNameSearch = { status: "ok"; routes: RouteSummary[] } | { status: "failed" | "busy" };

type Options = {
  provider?: Providers["routes"];
  fetcher?: (url: string, init?: RequestInit) => Promise<Response>;
  now?: () => number;
  timeoutMs?: number;
};
type Answer<T> = { status: "ok"; value: T } | { status: "busy" | "failed" };

const RELAY = "/api/itineraires/c2c";
const OFFICIAL_RELAY = "/api/itineraires/officiels";
/** Délai d’une source officielle. */
const OFFICIAL_LIMIT_MS = 25_000;
/** Ce qu'on attend encore des sources officielles quand les autres ont répondu : au-delà, elles complètent la liste ensuite. */
const OFFICIAL_GRACE_MS = 1_000;
/** Overpass, par le relais du serveur : deux essais de 25 s au plus de son côté. */
const OSM_RELAY = "/api/osm";
/** Au millième de degré, vers l'extérieur : des recherches voisines tombent sur les mêmes réponses gardées. */
const thousandth = (bbox: Bbox): Bbox => {
  const round = (value: number, how: (n: number) => number) => Number((how(Number((value * 1000).toFixed(6))) / 1000).toFixed(3));
  const [west, south, east, north] = bbox;
  return [round(west, Math.floor), round(south, Math.floor), round(east, Math.ceil), round(north, Math.ceil)];
};

/**
 * camptocamp, OpenStreetMap (Overpass), Chemins des Parcs et la Haute-Garonne par un relais du serveur, La Suisse à pied
 * directement chez geo.admin.ch, le GR 11 de Navarre dans un fichier du site.
 * Gardé le temps de la page, sauf les échecs.
 */
export function createRoutes({ provider = configured.routes, fetcher = fetch, now = Date.now, timeoutMs }: Options = {}) {
  const known = new Map<string, unknown>();
  const ask = async <T>(url: string, limitMs: number, label: string, read: (response: Response) => Promise<Answer<T>>): Promise<Answer<T>> => {
    const kept = known.get(url);
    if (kept !== undefined) return { status: "ok", value: kept as T };
    try {
      // Les relais sont sur le même site : ses cookies seulement (la protection d'accès de Vercel en dépend).
      const response = await fetcher(url, { credentials: "same-origin", signal: AbortSignal.timeout(timeoutMs ?? limitMs) });
      const answer = await read(response);
      if (answer.status === "ok") known.set(url, answer.value);
      else console.warn(`Réponse de ${label} inutilisable`, answer.status, response.status);
      return answer;
    } catch (error) {
      console.warn(`${label} injoignable`, error);
      return { status: "failed" };
    }
  };
  /** Réponse d'un relais : son état est dans le corps, quel que soit le code HTTP. Un échec réseau ou un corps illisible sont dits « failed ». */
  const relayed = <T>(url: string, limitMs: number, label: string, pick: (body: Record<string, unknown>) => T | null) =>
    ask<T>(url, limitMs, label, async (response) => {
      const body = (await response.json().catch(() => null)) as Record<string, unknown> | null;
      if (body?.status === "busy") return { status: "busy" };
      const value = body?.status === "ok" ? pick(body) : null;
      return value === null ? { status: "failed" } : { status: "ok", value };
    });
  const relay = <T>(url: string, pick: (body: Record<string, unknown>) => T | null) => relayed(url, 20_000, "le relais camptocamp", pick);
  /** Le relais a déjà vu passer le « hors délai » d'Overpass : il le dit « busy ». */
  const overpass = <T>(params: Record<string, string>, parse: (json: unknown) => T | null) =>
    relayed(`${OSM_RELAY}?${new URLSearchParams(params)}`, 60_000, "le relais OpenStreetMap", (body) => parse(body.data));
  const relayUrl = (params: Record<string, string>) => `${RELAY}?${new URLSearchParams(params)}`;
  const officialUrl = (params: Record<string, string>) => `${OFFICIAL_RELAY}?${new URLSearchParams(params)}`;
  /** Le GR 11 de Navarre est un fichier du site, préparé par script : rien ne part chez l'éditeur. */
  const navarre = () =>
    ask<NonNullable<ReturnType<typeof parseNavarre>>>(provider.nav!.url, OFFICIAL_LIMIT_MS, "le fichier du GR 11", async (response) => {
      const routes = response.ok ? parseNavarre(await response.json()) : null;
      return routes ? { status: "ok" as const, value: routes } : { status: "failed" as const };
    });
  const officialList = async (key: OfficialKey, bbox: Bbox): Promise<Answer<RouteSummary[]>> => {
    if (key === "nav") {
      const answer = await navarre();
      return answer.status === "ok" ? { status: "ok", value: navarreSummaries(answer.value, bbox) } : answer;
    }
    return relayed(officialUrl({ source: key, bbox: bbox.join(",") }), OFFICIAL_LIMIT_MS, OFFICIAL[key].label, (body) =>
      Array.isArray(body.routes) ? (body.routes as RouteSummary[]) : null);
  };
  const officialSheet = async (summary: RouteSummary): Promise<RouteSheet> => {
    const key = officialKeyOf(summary.id);
    if (!key) return { status: "failed" };
    if (key === "nav") {
      const answer = await navarre();
      const route = answer.status === "ok" ? answer.value.find((known) => known.id === summary.id) : undefined;
      return route ? { status: "ok", route } : { status: "failed" };
    }
    const params: Record<string, string> = key === "hg" ? { source: key, name: summary.name } : { source: key, id: String(summary.id) };
    const answer = await relayed(officialUrl(params), OFFICIAL_LIMIT_MS, OFFICIAL[key].label, (body) => (body.route ? (body.route as RouteDetails) : null));
    return answer.status === "ok" ? { status: "ok", route: answer.value } : { status: answer.status };
  };
  /** La Suisse à pied et les chemins seuls, chargés à la demande. */
  const traces = () => import("./traces");
  const swissOptions = { provider: provider.ch, fetcher, now, timeoutMs };
  return {
    async list(center: { lat: number; lng: number }, activity: RouteActivity | "", onMore?: (next: RoutesList) => void): Promise<RoutesList> {
      const bbox = thousandth(areaAround(center).bbox);
      const wanted: Source[] = [];
      if (provider.c2c.enabled) wanted.push("c2c");
      if (provider.osm.enabled && osmSearches(activity)) wanted.push("osm");
      // Randonnée seulement : la couche ne porte ni cotation ni autre activité.
      if (provider.ch.enabled && (activity === "" || activity === "randonnee")) wanted.push("ch");
      // Chargé avant tout envoi : s'il manque, rien ne part et aucune source n'est dite muette.
      const readers = wanted.some((source) => source !== "c2c") ? await traces().catch(() => null) : undefined;
      if (readers === null) return { routes: [], missing: [], busy: [], asked: [], copies: 0, swissCut: 0, waysCut: false, unloaded: true, askedAt: now() };
      // Randonnée seulement, et seulement les sources dont le territoire touche la zone.
      const officials = activity === "" || activity === "randonnee" ? officialTouched(bbox).filter((key) => provider[key]?.enabled) : [];
      const settled = new Map<OfficialKey, Answer<RouteSummary[]>>();
      const officialAnswers = officials.map((key) => officialList(key, bbox).then((answer) => { settled.set(key, answer); return answer; }));
      const answers = await Promise.all(
        wanted.map(async (source) => {
          if (source === "c2c") return relay(relayUrl({ bbox: bbox.join(","), activity }), (body) => (Array.isArray(body.routes) ? { routes: body.routes as RouteSummary[], cut: body.cut === true } : null));
          if (source === "ch") {
            const answer = await readers!.swissList(swissOptions, bbox, known).catch(() => ({ status: "failed" as const }));
            if (answer.status !== "ok") return answer;
            return { status: "ok" as const, value: answer.routes, outside: answer.outside };
          }
          const answer = await overpass({ kind: "routes", bbox: bbox.join(","), activity }, (json) => json);
          if (answer.status !== "ok") return answer;
          const relations = parseOverpassList(answer.value);
          const read = relations && readers!.withWays(relations, answer.value);
          return read ? { status: "ok" as const, value: read } : { status: "failed" as const };
        }),
      );
      const lists: RouteSummary[][] = [];
      const missing: Source[] = [];
      const busy: Source[] = [];
      const asked: Source[] = [];
      let copies = 0;
      let swissCut = 0;
      let waysCut = false;
      const c2c = answers[wanted.indexOf("c2c")];
      const own = c2c?.status === "ok" ? (c2c.value as { routes: RouteSummary[]; cut: boolean }) : { routes: [], cut: false };
      for (const [index, source] of wanted.entries()) {
        const answer = answers[index];
        if (answer.status !== "ok") {
          (answer.status === "busy" ? busy : missing).push(source);
          continue;
        }
        if ("outside" in answer && answer.outside) continue;
        asked.push(source);
        if (source === "c2c") lists.push(own.routes);
        else if (source === "ch") {
          swissCut = readers!.cutAt(answer.value as RouteSummary[]);
          lists.push(answer.value as RouteSummary[]);
        } else {
          const split = readers!.splitOsm(answer.value as RouteSummary[], own.routes, own.cut);
          copies = split.copies;
          waysCut = split.waysCut;
          lists.push(...split.lists);
        }
      }
      let grace: ReturnType<typeof setTimeout> | undefined;
      await Promise.race([Promise.all(officialAnswers), new Promise((done) => { grace = setTimeout(done, OFFICIAL_GRACE_MS); })]);
      clearTimeout(grace);

      const notes: string[] = [];
      const officialFailed: string[] = [];
      /** Ce qu'une réponse officielle apporte à la liste ; son échec ou sa coupe sont notés. */
      const take = (key: OfficialKey, answer: Answer<RouteSummary[]>): RouteSummary[] => {
        const { label } = OFFICIAL[key];
        if (answer.status !== "ok") {
          officialFailed.push(label);
          notes.push(answer.status === "busy" ? `${label} : trop de demandes à la fois, ses itinéraires manquent à la liste. Réessaie dans un moment.` : `${label} : pas de réponse lisible, ses itinéraires manquent à la liste.`);
          return [];
        }
        if (answer.value.length > MAX_PER_SOURCE) notes.push(`${label} : ${answer.value.length} itinéraires dans la zone, seuls ${MAX_PER_SOURCE} sont dans la liste.`);
        return answer.value;
      };
      const slow = officials.filter((key) => !settled.has(key));
      for (const key of officials) if (settled.has(key)) lists.push(take(key, settled.get(key)!));
      const waiting = new Set(slow);
      let routes = routesNear(lists, center);
      let late = 0;
      const state = (): RoutesList => ({
        routes, missing, busy, asked, copies, swissCut, waysCut, askedAt: now(), notes: [...notes],
        officialAsked: officials.map((key) => OFFICIAL[key].label), officialFailed: [...officialFailed], pending: [...waiting].map((key) => OFFICIAL[key].label), late,
      });
      const first = state();
      // Les lignes déjà lues ne bougent pas : ce qui arrive ensuite s'ajoute à la fin.
      for (const key of slow) {
        void officialAnswers[officials.indexOf(key)].then((answer) => {
          waiting.delete(key);
          const added = routesNear([take(key, answer)], center);
          routes = [...routes, ...added];
          late += added.length;
          onMore?.(state());
        });
      }
      return first;
    },
    /** Itinéraires camptocamp dont le nom correspond au texte, par le relais : jamais OpenStreetMap, jamais sans que la personne l'ait demandé. */
    async search(query: string, activity: RouteActivity | ""): Promise<RouteNameSearch> {
      if (!provider.c2c.enabled) return { status: "failed" };
      const answer = await relay(relayUrl({ q: query, activity }), (body) => (Array.isArray(body.routes) ? (body.routes as RouteSummary[]) : null));
      return answer.status === "ok" ? { status: "ok", routes: answer.value } : { status: answer.status };
    },
    async details(summary: RouteSummary, area: { bbox: Bbox }): Promise<RouteSheet> {
      if (summary.source === "off") return officialSheet(summary);
      if (summary.source === "ch") {
        try {
          return await (await traces()).createSwiss(swissOptions).route(summary.id);
        } catch (error) {
          console.warn("La Suisse à pied injoignable", error);
          return { status: "failed" };
        }
      }
      const answer =
        summary.source === "c2c"
          ? await relay(relayUrl({ id: String(summary.id) }), (body) => (body.route ? (body.route as RouteDetails) : null))
          : await (async () => {
              const bbox = thousandth(area.bbox);
              const way = summary.source === "osm-way" ? await traces().catch(() => null) : null;
              if (summary.source === "osm-way" && !way) return { status: "failed" as const };
              const params = { kind: "routes", bbox: bbox.join(","), activity: "", id: String(summary.id), ...(way ? { element: "way" } : {}) };
              return overpass(params, (json) => (way ? way.parseOverpassWay(json) : parseOverpassRoute(json, bbox)));
            })();
      return answer.status === "ok" ? { status: "ok", route: answer.value } : { status: answer.status };
    },
  };
}
