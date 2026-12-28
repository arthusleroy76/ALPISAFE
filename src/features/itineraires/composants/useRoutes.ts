import { useRef, useState } from "react";
import type { RouteActivity, RouteSummary } from "@/features/itineraires/logique/c2c";
import { NO_FILTERS, type RouteFilters } from "@/features/itineraires/logique/filters";
import { areaAround } from "@/shared/geo/geo";
import { toggleSelection } from "@/features/itineraires/logique/route-compare";
import type { NearRoute } from "@/features/itineraires/logique/routes";
import type { RouteSheet, RoutesList } from "@/features/itineraires/donnees/routes";
import { lazyRoutes } from "@/features/itineraires/donnees/routes-lazy";
import { createQueue } from "@/features/itineraires/logique/queue";

type Area = ReturnType<typeof areaAround>;
/** `refreshing` : on redemande les sources qui ont manqué, la liste et la fiche ouverte restent à l'écran. */
export type RouteSearch = { step: "idle" } | { step: "asking" } | { step: "found"; area: Area; activity: RouteActivity | ""; answer: RoutesList; refreshing?: boolean };
/** Activité choisie dans le filtre, et l'activité de la sortie d'alors : si celle-ci change, le filtre la suit. */
export type RouteChoice = { value: RouteActivity | ""; from: string };
export type OpenRoute = { route: RouteSummary; area: Area; askedAt: number } & ({ step: "asking" } | { step: "failed" } | { step: "busy" } | { step: "found"; answer: Extract<RouteSheet, { status: "ok" }> });

/** Rien ne part sans un geste, et rien n'est gardé après la page. */
export function useRoutes() {
  const [client] = useState(() => lazyRoutes());
  const [queue] = useState(createQueue);
  const [search, setSearch] = useState<RouteSearch>({ step: "idle" });
  const [open, setOpen] = useState<OpenRoute | null>(null);
  // Gardé ici et non dans la section : changer d'onglet ne remet pas le filtre à « Toutes ».
  const [choice, choose] = useState<RouteChoice | null>(null);
  // Gardés ici aussi : les filtres sur les résultats chargés survivent à un changement d'onglet.
  const [filters, setFilters] = useState<RouteFilters>(NO_FILTERS);
  // Le bloc de filtres est replié au départ ; ouvert ou fermé, il garde son état d'un onglet à l'autre.
  const [filtersOpen, setFiltersOpen] = useState(false);
  // Itinéraires cochés pour la comparaison, dans l'ordre des choix, et le tableau ouvert ou non.
  const [chosen, setChosen] = useState<RouteSummary[]>([]);
  const [comparing, setComparing] = useState(false);
  /** Seule la dernière demande a le droit de s'afficher. */
  const latest = useRef({ search: 0, sheet: 0 });

  const find = async (center: { lat: number; lng: number }, activity: RouteActivity | "") => {
    const request = (latest.current.search += 1);
    latest.current.sheet += 1;
    setOpen(null);
    // De nouveaux résultats : les choix des filtres (échelles, plages) viennent d'eux, on repart de zéro.
    setFilters(NO_FILTERS);
    setChosen([]);
    setComparing(false);
    setSearch({ step: "asking" });
    const area = areaAround(center);
    await ask(request, area, activity);
  };
  /** La liste dès les premières réponses ; les sources lentes la complètent ensuite. */
  const ask = async (request: number, area: Area, activity: RouteActivity | "") => {
    let more: RoutesList | null = null;
    const answer = await client.list(area.center, activity, (next) => {
      more = next;
      if (request === latest.current.search) setSearch((shown) => (shown.step === "found" ? { ...shown, answer: next } : shown));
    });
    if (request !== latest.current.search) return;
    setSearch({ step: "found", area, activity, answer: more ?? answer });
  };
  /** Même zone, même activité : seules les sources qui ont manqué repartent (les autres sont gardées), la fiche ouverte reste. */
  const refresh = async () => {
    if (search.step !== "found" || search.refreshing) return;
    const request = (latest.current.search += 1);
    const { area, activity } = search;
    setSearch({ ...search, refreshing: true });
    await ask(request, area, activity);
  };
  /** `null` : une autre fiche a été demandée ou celle-ci fermée entre-temps. */
  const openInArea = async (route: RouteSummary, area: Area): Promise<RouteSheet | null> => {
    const request = (latest.current.sheet += 1);
    const base = { route, area, askedAt: Date.now() };
    setComparing(false);
    setOpen({ ...base, step: "asking" });
    const answer = await client.details(route, area);
    if (request !== latest.current.sheet) return null;
    setOpen(answer.status === "ok" ? { ...base, step: "found", answer } : { ...base, step: answer.status });
    return answer;
  };
  const show = async (route: NearRoute) => {
    if (search.step === "found") await openInArea(route, search.area);
  };
  /** Itinéraire trouvé par son nom : sa fiche s'ouvre sans qu'une liste « autour du centre » existe. */
  const openRoute = (route: RouteSummary, center: { lat: number; lng: number }) => openInArea(route, areaAround(center));
  const retry = async () => {
    if (open) await openInArea(open.route, open.area);
  };
  const close = () => {
    latest.current.sheet += 1;
    setOpen(null);
  };

  const toggle = (route: RouteSummary) => setChosen((now) => toggleSelection(now, route));
  const clearChosen = () => setChosen([]);
  /** Fiche d'un itinéraire comparé : même zone et même mémoire que la fiche ouverte depuis la liste. */
  const details = (route: RouteSummary, wanted: () => boolean) =>
    search.step === "found" ? queue(() => client.details(route, search.area), wanted) : Promise.resolve<RouteSheet>({ status: "failed" });

  return { chosen, toggle, clearChosen, comparing, setComparing, details, search, open, find, refresh, show, openRoute, retry, close, choice, choose, filters, setFilters, filtersOpen, setFiltersOpen };
}

export type Routes = ReturnType<typeof useRoutes>;
