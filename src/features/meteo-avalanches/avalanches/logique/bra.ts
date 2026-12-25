/**
 * Bulletin d'estimation du risque d'avalanche (BRA) de Météo-France : lecture du XML d'un massif.
 * Forme : « Descriptif technique des informations du bulletin avalanche », Météo-France, 26/10/2023.
 * Rien n'est complété ni déduit. Licence et conditions : `docs/sources-et-licences.md`.
 */
import { readXml, XmlError } from "@/shared/validation/light";
import { readDetails, type BraDetails } from "./bra-details";
import { level, node, parisTime, text, type Json } from "./bra-read";
import type { Level } from "./slf";

export { parisTime };

export type Massif = { id: number; name: string; zone: string };
export type BraLevel = { level: Level; where: string | null; evolution: Level | null };
export type Bra = {
  massifId: number; massif: string; amended: boolean;
  writtenAt: number | null; publishedAt: number | null; validTo: number;
  levels: BraLevel[]; maxLevel: Level | null; summary: string;
  aspects: string[]; aspectsNote: string; warning: string; text: string; stability: string;
  trend: { level: Level | null; word: string; text: string; day: number | null } | null;
  details?: BraDetails;
};

export const OFFICIAL_BRA = "https://meteofrance.com/meteo-montagne";
export const BRA_WORDS: Record<Level, string> = { 1: "faible", 2: "limité", 3: "marqué", 4: "fort", 5: "très fort" };

/** Annexe 1 de la notice : identifiants et noms tels que publiés. L’Andorre (71), citée par la notice, n’est plus publiée par l’API. */
export const MASSIFS: Massif[] = [
  ...([[1, "Chablais"], [2, "Aravis"], [3, "Mont-Blanc"], [4, "Bauges"], [5, "Beaufortain"], [6, "Haute-Tarentaise"], [7, "Chartreuse"], [8, "Belledonne"], [9, "Maurienne"], [10, "Vanoise"], [11, "Haute-Maurienne"], [12, "Grandes-Rousses"], [14, "Vercors"], [15, "Oisans"]] as const).map(([id, name]) => ({ id, name, zone: "Alpes du Nord" })),
  ...([[13, "Thabor"], [16, "Pelvoux"], [17, "Queyras"], [18, "Dévoluy"], [19, "Champsaur"], [20, "Embrunais-Parpaillon"], [21, "Ubaye"], [22, "Haut-Var Haut-Verdon"], [23, "Mercantour"]] as const).map(([id, name]) => ({ id, name, zone: "Alpes du Sud" })),
  ...([[40, "Cinto-Rotondo"], [41, "Renoso-Incudine"]] as const).map(([id, name]) => ({ id, name, zone: "Corse" })),
  ...([[64, "Pays-Basque"], [65, "Aspe-Ossau"], [66, "Haute-Bigorre"], [67, "Aure-Louron"], [68, "Luchonnais"], [69, "Couserans"], [70, "Haute-Ariège"], [72, "Orlu-St-Barthélemy"], [73, "Capcir-Puymorens"], [74, "Cerdagne-Canigou"]] as const).map(([id, name]) => ({ id, name, zone: "Pyrénées" })),
];
export const massifById = (id: number) => MASSIFS.find((m) => m.id === id) ?? null;

const SIDES: Record<string, string> = { N: "nord", S: "sud", E: "est", O: "ouest", W: "ouest" };
/** Localisation d'un niveau : sous ou au-dessus d'une altitude, ou une partie du massif. */
export function describePlace(loc: string, altitude: string): string | null {
  const where = loc.trim();
  if (!where) return null;
  const height = /^[<>]\s*(\d+)$/.exec(where)?.[1] ?? (/^\d+$/.test(altitude) ? altitude : "");
  if (where.startsWith("<") && height) return `en dessous de ${height} m`;
  if (where.startsWith(">") && height) return `au-dessus de ${height} m`;
  if (SIDES[where]) return `partie ${SIDES[where]} du massif`;
  return `zone « ${where} »`;
}

const ASPECTS: Array<[string, string]> = [["N", "N"], ["NE", "NE"], ["E", "E"], ["SE", "SE"], ["S", "S"], ["SW", "SO"], ["W", "O"], ["NW", "NO"]];
const MAX_BYTES = 1_000_000;

/** `null` : ce n'est pas un bulletin lisible (erreur du service, XML douteux, niveau ou validité absents). */
export function parseBra(xml: string): Bra | null {
  if (!xml || xml.length > MAX_BYTES || /<!(DOCTYPE|ENTITY)/i.test(xml)) return null;
  const source = xml.replace(/^﻿/, "").trim();
  if (!source.startsWith("<")) return null;
  let document: Json;
  try {
    document = readXml(source, { attributePrefix: "" });
  } catch (error) {
    if (error instanceof XmlError) return null;
    throw error;
  }
  const root = node(document.BULLETINS_NEIGE_AVALANCHE);
  const card = node(root.CARTOUCHERISQUE);
  const risk = node(card.RISQUE);
  const validTo = parisTime(text(root.DATEVALIDITE) || text(root.DateValidite));
  const first = level(risk.RISQUE1);
  const massifId = Number(text(root.ID));
  if (validTo === null || first === null || !Number.isInteger(massifId)) return null;

  const levels: BraLevel[] = [{ level: first, where: describePlace(text(risk.LOC1), text(risk.ALTITUDE)), evolution: level(risk.EVOLURISQUE1) }];
  const second = level(risk.RISQUE2);
  if (second !== null) levels.push({ level: second, where: describePlace(text(risk.LOC2), text(risk.ALTITUDE)), evolution: level(risk.EVOLURISQUE2) });

  const slope = node(card.PENTE);
  const spontaneous = text(card.NATUREL);
  const triggered = text(card.ACCIDENTEL);
  const older = [spontaneous && `Départs spontanés : ${spontaneous}`, triggered && `Déclenchements skieurs : ${triggered}`].filter(Boolean).join("\n");
  const trendLevel = level(risk.RISQUEMAXIJ2);
  const trendWord = text(card.RisqueJ2);
  const trendText = text(card.CommentaireRisqueJ2);

  return {
    massifId, massif: text(root.MASSIF) || massifById(massifId)?.name || "", amended: text(root.AMENDEMENT) === "true",
    writtenAt: parisTime(text(root.DATEBULLETIN)), publishedAt: parisTime(text(root.DATEDIFFUSION)), validTo,
    levels, maxLevel: level(risk.RISQUEMAXI), summary: text(risk.COMMENTAIRE),
    aspects: ASPECTS.flatMap(([key, label]) => (text(slope[key]) === "true" ? [label] : [])), aspectsNote: text(slope.COMMENTAIRE),
    warning: text(card.AVIS), text: text(card.RESUME) || older, stability: text(node(root.STABILITE).TEXTE),
    trend: trendLevel === null && !trendWord && !trendText ? null : { level: trendLevel, word: trendWord, text: trendText, day: parisTime(text(risk.DATE_RISQUE_J2)) },
    details: readDetails(root),
  };
}

export const braState = ({ validTo }: Pick<Bra, "validTo">, now: number) => (now < validTo ? "valable" : "expire");
