import { useRef, useState } from "react";
import type { RouteActivity } from "@/domain/routes/c2c";
import { areaAround } from "@/domain/routes/geo";
import type { NearRoute } from "@/domain/routes/routes";
import { createRoutes, type RouteSheet, type RoutesList } from "@/lib/routes";

type Area = ReturnType<typeof areaAround>;
export type RouteSearch = { step: "idle" } | { step: "asking" } | { step: "found"; area: Area; activity: RouteActivity | ""; answer: RoutesList };
export type OpenRoute = { route: NearRoute } & ({ step: "asking" } | { step: "failed" } | { step: "busy" } | { step: "found"; answer: Extract<RouteSheet, { status: "ok" }> });

/** Rien ne part sans un geste, et rien n'est gardé après la page. */
export function useRoutes() {
  const [client] = useState(() => createRoutes());
  const [search, setSearch] = useState<RouteSearch>({ step: "idle" });
  const [open, setOpen] = useState<OpenRoute | null>(null);
  /** Seule la dernière demande a le droit de s'afficher. */
  const latest = useRef({ search: 0, sheet: 0 });

  const find = async (center: { lat: number; lng: number }, activity: RouteActivity | "") => {
    const request = (latest.current.search += 1);
    latest.current.sheet += 1;
    setOpen(null);
    setSearch({ step: "asking" });
    const area = areaAround(center);
    const answer = await client.list(area.center, activity);
    if (request !== latest.current.search) return;
    setSearch({ step: "found", area, activity, answer });
  };
  const show = async (route: NearRoute) => {
    if (search.step !== "found") return;
    const request = (latest.current.sheet += 1);
    setOpen({ route, step: "asking" });
    const answer = await client.details(route, search.area);
    if (request !== latest.current.sheet) return;
    setOpen(answer.status === "ok" ? { route, step: "found", answer } : { route, step: answer.status });
  };
  const close = () => {
    latest.current.sheet += 1;
    setOpen(null);
  };

  return { search, open, find, show, close };
}

export type Routes = ReturnType<typeof useRoutes>;
