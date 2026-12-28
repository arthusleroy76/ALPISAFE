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
export type Entry = { url: string; area: string };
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

/** `null` : flux illisible. Restent les avis réels, non verts, non annulés et non expirés. */
export function parseFeed(xml: string, now: number): Feed | null {
  const feed = read(xml, "feed");
  const updatedAt = instant(feed?.updated);
  if (!feed || updatedAt === null) return null;
  const entries = nodes(feed.entry).flatMap((entry) => {
    const link = nodes(entry.link).find((item) => text(item["@_type"]) === "application/cap+xml");
    const url = text(link?.["@_href"]);
    const expires = instant(entry.expires);
    const kept = text(entry.status) === "Actual" && text(entry.message_type) !== "Cancel" && text(entry.severity) !== "Minor" && expires !== null && expires > now;
    return kept && url ? [{ url, area: text(entry.areaDesc) }] : [];
  });
  return { updatedAt, entries };
}

/** `null` : avis à écarter (vert, levé, annulé, expiré). `undefined` : illisible, ce qui n'est pas « aucune vigilance ». */
export function parseCap(xml: string, now: number): Warning | null | undefined {
  const alert = read(xml, "alert");
  const infos = nodes(alert?.info);
  const info = infos.find((item) => text(item.language).startsWith("fr")) ?? infos[0];
  const sent = instant(alert?.sent);
  if (!alert || !info || sent === null) return undefined;
  const parameter = (name: string) => Number.parseInt(text(nodes(info.parameter).find((item) => text(item.valueName) === name)?.value), 10);
  const level = parameter("awareness_level");
  const type = parameter("awareness_type");
  const expires = instant(info.expires);
  const onset = instant(info.onset) ?? instant(info.effective);
  if (!Number.isInteger(level) || !Number.isInteger(type) || expires === null || onset === null) return undefined;
  const lifted = text(alert.msgType) === "Cancel" || [info.responseType].flat().includes("AllClear");
  if (level < 2 || level > 4 || lifted || expires <= now || text(alert.status) !== "Actual") return null;
  return {
    id: text(alert.identifier), level: level as Level, type, areas: nodes(info.area).map((area) => text(area.areaDesc)).filter(Boolean),
    onset, expires, sent, sender: text(info.senderName), description: text(info.description), instruction: text(info.instruction),
  };
}
