/**
 * Relais de Chemins des Parcs (WFS DataSud) et du PDIPR de la Haute-Garonne (Opendatasoft), côté serveur : DataSud pose
 * des cookies et limite les demandes simultanées, et aucune des deux sources ne voit l'adresse de la personne.
 * Réponses gardées une heure, plafonds par instance de serveur.
 */
import { groupHgRecords, PACA_PARKS, pacaKeyOf, parseHgRoute, parsePacaList, parsePacaRoute } from "@/features/itineraires/logique/official";
import type { RouteDetails, RouteSummary } from "@/features/itineraires/logique/c2c";
import type { Bbox } from "@/shared/geo/geo";
import { providers as configured, type Providers } from "@/shared/providers";
import { object } from "@/shared/validation/read";

const KEEP_MS = 3_600_000;
const PER_MINUTE = 30;
/** DataSud annonce 6 demandes simultanées par utilisateur : on reste dessous. */
const AT_ONCE = 4;
const TIMEOUT_MS = 20_000;
const PACA_LAYER = "parcs-naturels-regionaux-de-provence-alpes-cote-dazur:itineraires-de-randonnees-a-pied-a-velo-a-vtt-et-a-cheval";
const PACA_FIELDS = "id,name,name_fr,practice,source,difficulty,length,date_update,geometry";

export type OfficialList = { status: "ok"; routes: RouteSummary[] } | { status: "busy" | "failed" };
export type OfficialSheet = { status: "ok"; route: RouteDetails & { cut?: boolean; gaps?: boolean } } | { status: "busy" | "failed" };
type Read<T> = { status: "ok"; value: T } | { status: "busy" | "failed" };

type Options = {
  providers?: Pick<Providers["routes"], "paca" | "hg">;
  fetcher?: (url: string, init?: RequestInit) => Promise<Response>;
  now?: () => number;
};

const quoted = (value: string) => `'${value.replaceAll("'", "''")}'`;
const odsql = (value: string) => `"${value.replaceAll("\\", "\\\\").replaceAll('"', '\\"')}"`;

export function createOfficialServer({ providers = configured.routes, fetcher = fetch, now = Date.now }: Options = {}) {
  const kept = new Map<string, { answer: Promise<Read<unknown>>; until: number }>();
  /** Plafonds comptés à part : une source muette ne fait pas refuser l’autre. */
  const limits = { paca: { sent: [] as number[], running: 0 }, hg: { sent: [] as number[], running: 0 } };

  const ask = async <T>(source: "paca" | "hg", url: string, label: string, parse: (json: unknown) => T | null): Promise<Read<T>> => {
    limits[source].running += 1;
    try {
      const response = await fetcher(url, { cache: "no-store", signal: AbortSignal.timeout(TIMEOUT_MS) });
      if (response.status === 429) return { status: "busy" };
      const value = response.ok ? parse(await response.json()) : null;
      if (value !== null) return { status: "ok", value };
      console.warn(`Réponse de ${label} illisible`, response.status);
    } catch (error) {
      console.warn(`${label} injoignable`, error instanceof Error ? error.name : "");
    } finally {
      limits[source].running -= 1;
    }
    return { status: "failed" };
  };

  const read = <T>(source: "paca" | "hg", url: string, label: string, parse: (json: unknown) => T | null): Promise<Read<T>> => {
    const time = now();
    for (const [known, entry] of kept) if (time >= entry.until) kept.delete(known);
    const known = kept.get(url);
    if (known) return known.answer as Promise<Read<T>>;
    const limit = limits[source];
    limit.sent = limit.sent.filter((at) => time - at < 60_000);
    if (limit.sent.length >= PER_MINUTE || limit.running >= AT_ONCE) return Promise.resolve({ status: "busy" });
    limit.sent.push(time);
    const entry = { answer: ask(source, url, label, parse), until: time + KEEP_MS };
    kept.set(url, entry);
    void entry.answer.then((answer) => { if (answer.status !== "ok" && kept.get(url) === entry) kept.delete(url); });
    return entry.answer;
  };

  const pacaUrl = (filter: string) =>
    `${providers.paca!.url}?${new URLSearchParams({
      service: "WFS", version: "2.0.0", request: "GetFeature", typeNames: PACA_LAYER, outputFormat: "application/json", srsName: "EPSG:4326",
      propertyName: filter.includes("BBOX") ? PACA_FIELDS : `${PACA_FIELDS},advice_fr`,
      cql_filter: `practice='À pied' AND (source IS NULL OR source='') AND ${filter}`,
    })}`;

  const HG = "le PDIPR de la Haute-Garonne";
  /** Date du jeu entier ; sans elle, les fiches restent lisibles et la disent inconnue. */
  const hgDate = () =>
    read("hg", providers.hg!.url, HG, (json) => String(object(object(object(json).metas).default).modified ?? "")).then((date) => (date.status === "ok" ? date.value : null));

  return {
    async list(source: "paca" | "hg", box: Bbox): Promise<OfficialList> {
      if (!providers[source]?.enabled) return { status: "failed" };
      const [west, south, east, north] = box;
      if (source === "paca") {
        const found = await read("paca", pacaUrl(`name IN (${PACA_PARKS.map((park) => quoted(park.name)).join(",")}) AND BBOX(geometry,${box.join(",")},'EPSG:4326')`), "Chemins des Parcs", parsePacaList);
        return found.status === "ok" ? { status: "ok", routes: found.value } : found;
      }
      const [date, found] = await Promise.all([
        hgDate(),
        read(
          "hg",
          `${providers.hg!.url}/records?${new URLSearchParams({
            select: "count(*) as n", group_by: "nom_itineraire,type_itineraire", limit: "100",
            where: `intersects(geo_shape, geom'POLYGON((${west} ${south}, ${east} ${south}, ${east} ${north}, ${west} ${north}, ${west} ${south}))')`,
          })}`,
          HG,
          (json) => (groupHgRecords(json) ? (json as object) : null),
        ),
      ]);
      if (found.status !== "ok") return found;
      return { status: "ok", routes: groupHgRecords(found.value, date)! };
    },
    async pacaRoute(id: number): Promise<OfficialSheet> {
      const key = providers.paca?.enabled ? pacaKeyOf(id) : null;
      if (!key) return { status: "failed" };
      const found = await read("paca", pacaUrl(`id=${key.number} AND name=${quoted(key.park)}`), "Chemins des Parcs", parsePacaRoute);
      return found.status === "ok" ? { status: "ok", route: found.value } : found;
    },
    async hgRoute(name: string): Promise<OfficialSheet> {
      if (!providers.hg?.enabled) return { status: "failed" };
      const [date, found] = await Promise.all([
        hgDate(),
        read("hg", `${providers.hg.url}/exports/geojson?${new URLSearchParams({ where: `nom_itineraire=${odsql(name)}` })}`, HG, (json) => json as object),
      ]);
      if (found.status !== "ok") return found;
      const route = parseHgRoute(found.value, name, date);
      return route ? { status: "ok", route } : { status: "failed" };
    },
  };
}

export const officialServer = createOfficialServer();
