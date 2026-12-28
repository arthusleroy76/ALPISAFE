import { useRef, useState } from "react";
import type { HutArea, NearHut } from "@/features/refuges/logique/refuges";
import type { Waypoint } from "@/features/itineraires/logique/waypoints";
import { createRefuges, type HutComments, type HutList, type HutOpening, type HutSheet, type TerrainList } from "@/features/refuges/donnees/refuges";
import type { createWaypoints, WaypointSheet } from "@/features/itineraires/donnees/waypoints";

export type HutSearch = { step: "idle" } | { step: "asking" } | { step: "failed" } | { step: "found"; area: HutArea; answer: Extract<HutList, { status: "ok" }> };
export type TerrainSearch = { step: "idle" } | { step: "asking" } | { step: "failed" } | { step: "found"; kind: HutArea["kind"]; answer: Extract<TerrainList, { status: "ok" }> };
type NearWaypoint = Waypoint & { distanceM: number };
export type WaypointSearch = { step: "idle" | "asking" | "busy" | "failed" } | { step: "found"; kind: HutArea["kind"]; points: NearWaypoint[]; truncated: boolean };
export type OpenWaypoint = { point: NearWaypoint } & ({ step: "asking" | "busy" | "failed" } | { step: "found"; answer: Extract<WaypointSheet, { status: "ok" }> });
/** Demandée en même temps que la fiche, mais jamais à sa place : une panne des commentaires ne cache pas la fiche. */
export type OpenComments = { step: "asking" } | { step: "failed" } | { step: "found"; answer: Extract<HutComments, { status: "ok" }> };
/** Demandée à part : Overpass peut être lent ou en panne sans retenir la fiche. */
export type OpenOpening = { step: "asking" } | { step: "failed" } | { step: "found"; answer: Extract<HutOpening, { status: "ok" }> };
/** `opening` à `null` : Overpass est coupé. */
export type OpenHut = { hut: NearHut; comments: OpenComments; opening: OpenOpening | null } & ({ step: "asking" } | { step: "failed" } | { step: "found"; answer: Extract<HutSheet, { status: "ok" }> });

/** Rien ne part sans un geste, et rien n'est gardé après la page. */
export function useRefuges() {
  const [client] = useState(() => createRefuges());
  const [search, setSearch] = useState<HutSearch>({ step: "idle" });
  const [open, setOpen] = useState<OpenHut | null>(null);
  /** Les hébergements trouvés se posent sur la carte tant que la personne le veut. */
  const [mapped, setMapped] = useState(true);
  const [terrain, setTerrain] = useState<TerrainSearch>({ step: "idle" });
  const [waypoints, setWaypoints] = useState<WaypointSearch>({ step: "idle" });
  const [waypoint, setWaypoint] = useState<OpenWaypoint | null>(null);
  /** Seule la dernière demande a le droit de s'afficher. */
  const latest = useRef({ search: 0, sheet: 0, terrain: 0, waypoints: 0, waypoint: 0 });
  /** Chargé au premier clic : la carte n'en porte pas le poids avant. */
  const c2c = useRef<Promise<ReturnType<typeof createWaypoints> | null> | null>(null);
  const waypointClient = () =>
    (c2c.current ??= import("@/features/itineraires/donnees/waypoints").then((module) => module.createWaypoints()).catch(() => {
      c2c.current = null;
      return null;
    }));

  const findTerrain = async (area: HutArea) => {
    const request = (latest.current.terrain += 1);
    setTerrain({ step: "asking" });
    const answer = await client.points(area);
    if (request !== latest.current.terrain) return;
    setTerrain(answer.status === "ok" ? { step: "found", kind: area.kind, answer } : { step: "failed" });
  };
  const findWaypoints = async (area: HutArea) => {
    const request = (latest.current.waypoints += 1);
    latest.current.waypoint += 1;
    setWaypoint(null);
    setWaypoints({ step: "asking" });
    const answer = await (await waypointClient())?.list(area.bbox);
    if (request !== latest.current.waypoints) return;
    if (answer?.status !== "ok") return setWaypoints({ step: answer?.status ?? "failed" });
    const { hutsNear } = await import("@/features/refuges/logique/refuges");
    setWaypoints({ step: "found", kind: area.kind, points: hutsNear(answer.points, area), truncated: answer.truncated });
  };
  const showWaypoint = async (point: NearWaypoint) => {
    const request = (latest.current.waypoint += 1);
    setWaypoint({ point, step: "asking" });
    const answer = await (await waypointClient())?.details(point.id);
    if (request !== latest.current.waypoint) return;
    setWaypoint(answer?.status === "ok" ? { point, step: "found", answer } : { point, step: answer?.status ?? "failed" });
  };
  const closeWaypoint = () => {
    latest.current.waypoint += 1;
    setWaypoint(null);
  };

  const find = async (area: HutArea) => {
    const request = (latest.current.search += 1);
    latest.current.sheet += 1;
    setOpen(null);
    setSearch({ step: "asking" });
    const answer = await client.list(area);
    if (request !== latest.current.search) return;
    setSearch(answer.status === "ok" ? { step: "found", area, answer } : { step: "failed" });
  };
  const show = async (hut: NearHut) => {
    const request = (latest.current.sheet += 1);
    setOpen({ hut, step: "asking", comments: { step: "asking" }, opening: client.opens ? { step: "asking" } : null });
    if (client.opens) {
      void client.opening(hut).then((answer) => {
        if (request !== latest.current.sheet) return;
        setOpen((shown) => shown && { ...shown, opening: answer.status === "ok" ? { step: "found", answer } : { step: "failed" } });
      });
    }
    const [answer, comments] = await Promise.all([client.details(hut.id), client.comments(hut.id)]);
    if (request !== latest.current.sheet) return;
    const commentsState: OpenComments = comments.status === "ok" ? { step: "found", answer: comments } : { step: "failed" };
    setOpen((shown) => {
      const opening = shown?.opening ?? null;
      return answer.status === "ok" ? { hut, step: "found", answer, comments: commentsState, opening } : { hut, step: "failed", comments: commentsState, opening };
    });
  };
  const close = () => {
    latest.current.sheet += 1;
    setOpen(null);
  };

  return { search, open, mapped, setMapped, find, show, close, opens: client.opens, terrain, findTerrain, waypoints, findWaypoints, waypoint, showWaypoint, closeWaypoint };
}

export type Refuges = ReturnType<typeof useRefuges>;
