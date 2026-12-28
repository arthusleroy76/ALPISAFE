import { DAY_STARTS, isDay, matchStations, MAX_PAGES, nextDay, PAGE_SIZE, readBoard, tooFarAhead, type Call, type Passage, type Station } from "@/features/parkings/logique/departures";
import type { Stop } from "@/features/parkings/logique/stops";
import { providers as configured } from "@/shared/providers";

/** Un tableau lu jusqu'à `time` seulement : des passages de `station` manquent après. */
export type Cut = { station: string; time: string; nextNight: boolean };

export type Departures =
  | { status: "ok"; stations: string[]; passages: Passage[]; cut: Cut[]; askedAt: number }
  /** `stations` : les arrêts suisses retenus avant la panne, pour le lien de secours. */
  | { status: "failed"; stations?: string[] }
  | { status: "unmatched" | "too-far" | "bad-day" };

type Options = {
  provider?: { enabled: boolean; url: string };
  fetcher?: (url: string, init?: RequestInit) => Promise<Response>;
  now?: () => number;
  timeoutMs?: number;
};

/** La journée en cours porte retards et suppressions : au-delà, la réponse gardée est redemandée. */
const TODAY_KEPT_MS = 2 * 60_000;
/** Seuls les champs lus : 1 Ko au lieu de 90 Ko pour le tableau d'Arolla. */
const BOARD_FIELDS = ["station/name", "stationboard/stop/departure", "stationboard/stop/delay", "stationboard/cancelled", "stationboard/to", "stationboard/category", "stationboard/number"];
const LOCATION_FIELDS = ["stations/id", "stations/name", "stations/icon", "stations/coordinate"];

const query = (values: Record<string, string>, fields: string[]) =>
  new URLSearchParams([...Object.entries(values), ...fields.map((field) => ["fields[]", field])]).toString();

export function createDepartures({ provider = configured.departures, fetcher = fetch, now = Date.now, timeoutMs = 30_000 }: Options = {}) {
  /** Gardées tant que la page reste ouverte, rien sur l'appareil. */
  const kept = new Map<string, { answer: Departures; at: number }>();

  async function read(path: string) {
    const response = await fetcher(`${provider.url}${path}`, { signal: AbortSignal.timeout(timeoutMs) });
    if (!response.ok) throw new Error(`transport.opendata.ch : HTTP ${response.status}`);
    return (await response.json()) as unknown;
  }

  /** Un tableau d'une journée. Le service coupe à `limit` : on reprend à l'heure du dernier passage, trois pages au plus. */
  async function board(station: Station, day: string, type: "departure" | "arrival") {
    const end = `${nextDay(day)}T${DAY_STARTS}`;
    let from = `${day}T${DAY_STARTS}`;
    const calls = new Map<string, Call>();
    let name = station.name;
    let cut = false;
    let readUpTo = from;
    for (let page = 0; page < MAX_PAGES; page += 1) {
      const answer = readBoard(await read(`/stationboard?${query({
        id: station.id, datetime: from.replace("T", " "), limit: String(PAGE_SIZE), showCancelled: "1", ...(type === "arrival" ? { type } : {}),
      }, BOARD_FIELDS)}`));
      if (!answer) throw new Error("transport.opendata.ch : tableau illisible");
      name = answer.name;
      const before = calls.size;
      for (const call of answer.passages) if (call.at >= `${day}T${DAY_STARTS}` && call.at < end) calls.set(`${call.at}|${call.line}|${call.to}`, call);
      const last = answer.passages.at(-1)?.at ?? end;
      cut = answer.passages.length >= PAGE_SIZE && last < end;
      readUpTo = last;
      if (!cut || calls.size === before) break;
      from = last;
    }
    return { name, cutAt: cut ? readUpTo : null, calls: [...calls.values()] };
  }

  async function match(stop: Stop) {
    const found = await Promise.all(stop.positions.map(async (position) => {
      const answer = await read(`/locations?${query({ x: String(position.lat), y: String(position.lng), type: "station" }, LOCATION_FIELDS)}`);
      const stations = matchStations(answer, position, stop.kind);
      if (!stations) throw new Error("transport.opendata.ch : arrêts illisibles");
      return stations;
    }));
    return [...new Map(found.flat().map((station) => [station.id, station])).values()];
  }

  async function timetable(stations: Station[], day: string, today: string): Promise<Departures> {
    const passages = new Map<string, Passage>();
    const names: string[] = [];
    /** Par arrêt, l'heure la plus tôt à partir de laquelle un de ses deux tableaux manque. */
    const cuts = new Map<string, string>();
    for (const station of stations) {
      for (const type of ["departure", "arrival"] as const) {
        const answer = await board(station, day, type);
        if (answer.cutAt && answer.cutAt < (cuts.get(answer.name) ?? "9999")) cuts.set(answer.name, answer.cutAt);
        if (type === "departure") names.push(answer.name);
        const arrival = type === "arrival";
        for (const call of answer.calls) {
          // Une arrivée ne dit pas sa provenance : seules celles qui finissent ici sont gardées (le car qui amène).
          if (arrival && call.to !== answer.name) continue;
          const delayed = day === today && (call.delayMin ?? 0) > 0;
          passages.set(`${call.at}|${call.line}|${call.to}|${type}`, {
            ...call, delayMin: delayed ? call.delayMin : null, arrival, station: answer.name,
            time: call.at.slice(11), nextNight: !call.at.startsWith(day),
          });
        }
      }
    }
    return {
      status: "ok",
      stations: [...new Set(names)],
      passages: [...passages.values()].sort((a, b) => a.at.localeCompare(b.at)),
      cut: [...cuts].map(([station, at]) => ({ station, time: at.slice(11), nextNight: !at.startsWith(day) })),
      askedAt: now(),
    };
  }

  /** `day` est demandé tel quel, ou refusé : une date vide ou passée n'est jamais remplacée. `today` : la journée en cours en Suisse. */
  return async function find(stop: Stop, day: string, today: string): Promise<Departures> {
    if (!isDay(day) || day < today) return { status: "bad-day" };
    if (tooFarAhead(day, today)) return { status: "too-far" };
    if (!provider.enabled) return { status: "failed" };
    const key = [stop.type, stop.id, ...stop.positions.map(({ lat, lng }) => `${lat},${lng}`), day, today].join("|");
    const known = kept.get(key);
    if (known && (day !== today || now() - known.at <= TODAY_KEPT_MS)) return known.answer;
    let stations: Station[] = [];
    try {
      stations = await match(stop);
      const answer = stations.length ? await timetable(stations, day, today) : { status: "unmatched" as const };
      kept.set(key, { answer, at: now() });
      return answer;
    } catch (error) {
      console.warn("Horaires suisses non lus", error);
      return stations.length ? { status: "failed", stations: stations.map((station) => station.name) } : { status: "failed" };
    }
  };
}
