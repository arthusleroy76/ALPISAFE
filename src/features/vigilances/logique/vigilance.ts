/**
 * Vigilances de Météo-France redistribuées par MeteoAlarm : lecture du flux Atom publié et de chaque avis CAP qu'il
 * liste. Le niveau se lit dans `awareness_level`, jamais dans le titre : des avis levés gardent « Vigilance jaune ».
 */
import { readXml, XmlError } from "@/shared/validation/light";

export type Level = 2 | 3 | 4;
/** `type` : numéro `awareness_type` de MeteoAlarm. `areas` : départements tels que nommés par l'avis. */
export type Warning = {
  id: string; level: Level; type: number; areas: string[];
  onset: number; expires: number; sent: number; sender: string; description: string; instruction: string;
};
/** `readable` à faux : l'entrée ne dit pas ce qu'elle est ; `live` : pas encore expirée ; `supersedes` : annonce de mise à jour ou d'annulation. */
export type Entry = { url: string; area: string; sent: number; live: boolean; supersedes: boolean; readable: boolean };
export type Feed = { updatedAt: number; entries: Entry[] };

/** Nom de département comparable : sans accents, traits d'union ni casse (« Hautes Alpes » et « Hautes-Alpes »). */
export const areaKey = (name: string) => name.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().replace(/[^a-z]+/g, " ").trim();

type Node = Record<string, unknown>;
const node = (value: unknown): Node => (value && typeof value === "object" ? (value as Node) : {});
const nodes = (value: unknown): Node[] => (Array.isArray(value) ? value : value === undefined ? [] : [value]).map(node);
const text = (value: unknown) => (typeof value === "string" ? value.trim() : "");
const instant = (value: unknown) => {
  const read = Date.parse(text(value));
  return Number.isFinite(read) ? read : null;
};

function read(xml: string, root: string): Node | null {
  if (!xml || /<!(DOCTYPE|ENTITY)/i.test(xml)) return null;
  try {
    const found = readXml(xml.replace(/^﻿/, "").trim(), { stripNamespaces: true, attributePrefix: "@_" })[root];
    return found && typeof found === "object" ? (found as Node) : null;
  } catch (error) {
    if (error instanceof XmlError) return null;
    throw error;
  }
}

const TRIALS = ["Test", "Exercise", "System", "Draft"];
const TYPES = ["Alert", "Update", "Cancel"];

/** `null` : flux illisible, ou sans aucune entrée. Les essais du service sont écartés, rien d'autre. */
export function parseFeed(xml: string, now: number): Feed | null {
  const feed = read(xml, "feed");
  const updatedAt = instant(feed?.updated);
  if (!feed || updatedAt === null || feed.entry === undefined) return null;
  const entries = nodes(feed.entry).flatMap((entry) => {
    const status = text(entry.status);
    if (TRIALS.includes(status)) return [];
    const link = nodes(entry.link).find((item) => text(item["@_type"]) === "application/cap+xml");
    const [sent, expires, type, area] = [instant(entry.sent), instant(entry.expires), text(entry.message_type), text(entry.areaDesc)];
    const readable = status === "Actual" && TYPES.includes(type) && sent !== null && expires !== null && !!area;
    return [{ url: text(link?.["@_href"]), area, sent: sent ?? 0, live: expires !== null && expires > now, supersedes: type !== "Alert", readable }];
  });
  return { updatedAt, entries };
}

/** `replaces` : identifiants des avis que celui-ci remplace ou annule. */
export type Cap = { id: string; replaces: string[]; warnings: Warning[] };

/** `undefined` : avis illisible ou douteux, ce qui n'est pas « aucune vigilance ». Les avis verts, levés ou expirés n'en donnent aucune. */
export function parseCap(xml: string, now: number): Cap | undefined {
  const alert = read(xml, "alert");
  const [id, status, type, sent] = [text(alert?.identifier), text(alert?.status), text(alert?.msgType), instant(alert?.sent)];
  if (!alert || !id || sent === null || !TYPES.includes(type)) return undefined;
  if (TRIALS.includes(status)) return { id, replaces: [], warnings: [] };
  if (status !== "Actual") return undefined;
  const references = text(alert.references).split(/\s+/).filter(Boolean).map((item) => item.split(",")[1]);
  if (references.some((item) => !item)) return undefined;
  const replaces = type === "Alert" ? [] : references;
  if (type === "Cancel") return replaces.length ? { id, replaces, warnings: [] } : undefined;
  const french = nodes(alert.info).filter((info) => text(info.language).startsWith("fr"));
  if (!french.length) return undefined;
  const warnings: Warning[] = [];
  for (const [index, info] of french.entries()) {
    if ([info.responseType].flat().includes("AllClear")) continue;
    const parameter = (name: string) => Number.parseInt(text(nodes(info.parameter).find((item) => text(item.valueName) === name)?.value), 10);
    const [level, phenomenon] = [parameter("awareness_level"), parameter("awareness_type")];
    const [expires, onset] = [instant(info.expires), instant(info.onset) ?? instant(info.effective)];
    const areas = nodes(info.area).map((area) => text(area.areaDesc)).filter(Boolean);
    if (![1, 2, 3, 4].includes(level) || !Number.isInteger(phenomenon) || expires === null || onset === null || !areas.length) return undefined;
    if (level === 1 || expires <= now) continue;
    warnings.push({
      id: index ? `${id}#${index}` : id, level: level as Level, type: phenomenon, areas, onset, expires, sent,
      sender: text(info.senderName), description: text(info.description), instruction: text(info.instruction),
    });
  }
  return { id, replaces, warnings };
}
