import { DAY_STARTS, departureDay, matchStations, MAX_PAGES, nextDay, PAGE_SIZE, readBoard, tooFarAhead, type Call, type Passage, type Station } from "@/features/parkings/logique/departures";
import type { Stop } from "@/features/parkings/logique/stops";
import { providers as configured } from "@/shared/providers";

export type Departures =
  | { status: "ok"; day: string; stations: string[]; passages: Passage[]; cut: boolean; askedAt: number }
  | { status: "unmatched" | "too-far" | "failed" };

type Options = {
  provider?: { enabled: boolean; url: string };
  fetcher?: (url: string, init?: RequestInit) => Promise<Response>;
  now?: () => number;
  timeoutMs?: number;
};

/** Seuls les champs lus : 1 Ko au lieu de 90 Ko pour le tableau d'Arolla. */
const BOARD_FIELDS = ["station/name", "stationboard/stop/departure", "stationboard/stop/delay", "stationboard/cancelled", "stationboard/to", "stationboard/category", "stationboard/number"];
const LOCATION_FIELDS = ["stations/id", "stations/name", "stations/icon", "stations/coordinate"];

const query = (values: Record<string, string>, fields: string[]) =>
  new URLSearchParams([...Object.entries(values), ...fields.map((field) => ["fields[]", field])]).toString();

export function createDepartures({ provider = configured.departures, fetcher = fetch, now = Date.now, timeoutMs = 30_000 }: Options = {}) {
  /** Gardées tant que la page reste ouverte, rien sur l'appareil. */
  const kept = new Map<string, Departures>();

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
      if (!cut || calls.size === before) break;
      from = last;
    }
    return { name, cut, calls: [...calls.values()] };
  }

  async function ask(stop: Stop, day: string, today: string): Promise<Departures> {
    const found = await Promise.all(stop.positions.map(async (position) => {
      const answer = await read(`/locations?${query({ x: String(position.lat), y: String(position.lng), type: "station" }, LOCATION_FIELDS)}`);
      const stations = matchStations(answer, position, stop.kind);
      if (!stations) throw new Error("transport.opendata.ch : arrêts illisibles");
      return stations;
    }));
    const stations = [...new Map(found.flat().map((station) => [station.id, station])).values()];
    if (!stations.length) return { status: "unmatched" };

    const passages = new Map<string, Passage>();
    const names: string[] = [];
    let cut = false;
    for (const station of stations) {
      for (const type of ["departure", "arrival"] as const) {
        const answer = await board(station, day, type);
        cut ||= answer.cut;
        if (type === "departure") names.push(answer.name);
        const arrival = type === "arrival";
        for (const call of answer.calls) {
          // Une arrivée ne dit pas sa provenance : seules celles qui finissent ici sont gardées (le car qui amène).
          if (arrival && call.to !== answer.name) continue;
          const delayed = day === today && call.at.startsWith(today) && (call.delayMin ?? 0) > 0;
          passages.set(`${call.at}|${call.line}|${call.to}|${type}`, {
            ...call, delayMin: delayed ? call.delayMin : null, arrival, station: answer.name,
            time: call.at.slice(11), nextNight: !call.at.startsWith(day),
          });
        }
      }
    }
    return { status: "ok", day, stations: [...new Set(names)], passages: [...passages.values()].sort((a, b) => a.at.localeCompare(b.at)), cut, askedAt: now() };
  }

  return async function find(stop: Stop, wanted: string, today: string): Promise<Departures> {
    const day = departureDay(wanted, today);
    if (tooFarAhead(day, today)) return { status: "too-far" };
    if (!provider.enabled) return { status: "failed" };
    const key = `${stop.type}-${stop.id}|${day}`;
    const known = kept.get(key);
    if (known) return known;
    try {
      const answer = await ask(stop, day, today);
      kept.set(key, answer);
      return answer;
    } catch (error) {
      console.warn("Horaires suisses non lus", error);
      return { status: "failed" };
    }
  };
}
