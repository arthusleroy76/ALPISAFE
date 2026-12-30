"use client";

import dynamic from "next/dynamic";
import { useRouter } from "next/navigation";
import { Suspense, useCallback, useEffect, useMemo, useReducer, useRef, useState, type ReactNode } from "react";
import { MassifUrl } from "@/features/carte/composants/MassifUrl";
import type { MapApi, MapStatus, MapView } from "@/features/carte/composants/MapCanvas";
import { MapBar, mapData, useMapFrame } from "@/features/carte/composants/MapFrame";
import { useMapMode } from "@/features/carte/composants/useMapMode";
import type { MapHome } from "@/features/carte/logique/camera";
import { PLACE_SEARCH_ENABLED, PlaceSearch } from "@/shared/recherche-lieux/PlaceSearch";
import { SIDE_PANEL, useMedia, WIDE_BAR } from "@/shared/hooks/useMedia";
import { useEffectiveTheme } from "@/ui/composants/ThemeToggle";
import { Icon } from "@/ui/composants/Icon";
import { CARTE_VIEW } from "@/features/massifs/massifs";
import { ACTIVE_DIRECTION, getDirection } from "@/ui/styles/tokens";
import { initialTileHealth, resolveBasemap, tileHealthReducer } from "@/features/carte/logique/basemap";
import { newDraft } from "@/features/preparation-sorties/logique/parcours/draft";
import { PLACE_NAME_MAX, prepHref } from "@/features/preparation-sorties/logique/parcours/prep";
import type { Place, SearchSource } from "@/shared/recherche-lieux/places";
import { fr } from "@/shared/i18n/fr";
import { carteTexts as t } from "@/shared/i18n/fr-carte";
import { useStoredValue } from "@/shared/stockage/browser-store";
import { newOutingId, writeOuting } from "@/features/preparation-sorties/donnees/outing-store";
import { parsePreferences } from "@/shared/stockage/preferences";
import { DEFAULT_LAYERS } from "@/features/carte/style/style";
import { providers } from "@/shared/providers";

const MapCanvas = dynamic(() => import("@/features/carte/composants/MapCanvas"), { ssr: false, loading: () => <p className="map-loading">{t.loading}</p> });

const NONE: never[] = [];
const noop = () => {};
/** Place du nom écrit au-dessus du repère, que le bandeau ne doit pas couvrir sur un petit écran. */
const MARKER_PX = 48;

type Chosen = { place: Place; source: SearchSource };

/** La carte réduite : chercher un lieu, le voir, commencer à préparer la sortie. */
export function SimpleMap({ intro }: { intro: ReactNode }) {
  const router = useRouter();
  const theme = useEffectiveTheme();
  const side = useMedia(SIDE_PANEL);
  const wide = useMedia(WIDE_BAR);
  const [prefs] = useStoredValue("alpisafe:carte", parsePreferences);

  const [status, setStatus] = useState<MapStatus | "loading">("loading");
  const [view, setView] = useState<MapView>({ lng: CARTE_VIEW.center[0], lat: CARTE_VIEW.center[1], zoom: CARTE_VIEW.zoom });
  const [ign, onIgn] = useReducer(tileHealthReducer, providers.ign.enabled, initialTileHealth);
  const [dataError, setDataError] = useState(false);
  const [chosen, setChosen] = useState<Chosen | null>(null);
  const [saving, setSaving] = useState(false);
  const [unsaved, setUnsaved] = useState(false);

  const api = useRef<MapApi | null>(null);
  const relief = useMapMode(api);
  /** Massif demandé par l'adresse : c'est alors lui, la vue de départ. */
  const massifHome = useRef<MapHome | null>(null);
  const root = useRef<HTMLDivElement>(null);
  const { size, setSize } = useMapFrame(root);
  const bar = useRef<HTMLDivElement>(null);
  const card = useRef<HTMLElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const busy = useRef(false);
  /** Relu par la carte quand Next réaffiche la page gardée en mémoire. */
  const lastView = useRef(view);
  const initialView = useMemo(
    () => ({
      get center(): [number, number] {
        return [lastView.current.lng, lastView.current.lat];
      },
      get zoom() {
        return lastView.current.zoom;
      },
      get bearing() {
        return lastView.current.bearing;
      },
      get pitch() {
        return lastView.current.pitch;
      },
    }),
    [],
  );

  const onApi = useCallback((next: MapApi | null) => {
    api.current = next;
    if (!next) setStatus("loading");
  }, []);
  const onView = (next: MapView) => {
    lastView.current = next;
    setView(next);
  };

  // Page quittée : au retour, le bouton doit de nouveau répondre.
  useEffect(
    () => () => {
      busy.current = false;
      setSaving(false);
      setUnsaved(false);
    },
    [],
  );

  useEffect(() => {
    if (chosen) heading.current?.focus({ preventScroll: true });
  }, [chosen]);

  // Le lieu se cadre dans la partie de la carte que ni le bandeau ni l'encart ne couvrent.
  useEffect(() => {
    if (!chosen || status !== "ready" || !root.current || !bar.current || !card.current) return;
    const box = root.current.getBoundingClientRect();
    const top = bar.current.getBoundingClientRect();
    const bottom = card.current.getBoundingClientRect();
    api.current?.pad(
      window.matchMedia(SIDE_PANEL).matches
        ? { top: 0, right: 0, bottom: 0, left: top.right - box.left }
        : { top: top.bottom - box.top + MARKER_PX, right: 0, bottom: box.bottom - bottom.top, left: 0 },
    );
    api.current?.flyTo([chosen.place.lng, chosen.place.lat], chosen.place.zoom);
  }, [chosen, status, side]);

  const basemap = resolveBasemap({ preference: prefs.basemap === "photo" ? "topo-alpes" : prefs.basemap, center: view, ignStatus: ign.status });
  const terrainDown = relief.terrainDown;
  const threeD = relief.mode === "3d";
  const styleInput = useMemo(
    () => ({
      palette: getDirection(ACTIVE_DIRECTION)[theme],
      providers: terrainDown ? { ...providers, terrain: { ...providers.terrain, enabled: false } } : providers,
      basemap: basemap.active, terrain: threeD, layers: DEFAULT_LAYERS, segments: NONE, waypoints: NONE, variant: NONE, preview: NONE,
    }),
    [theme, basemap.active, terrainDown, threeD],
  );
  const marked = useMemo(() => (chosen ? { lng: chosen.place.lng, lat: chosen.place.lat, name: chosen.place.name } : null), [chosen]);

  const pick = (place: Place, source: SearchSource) => {
    setUnsaved(false);
    setChosen({ place, source });
  };
  const close = () => {
    setChosen(null);
    bar.current?.querySelector<HTMLInputElement>('input[type="search"]')?.focus();
  };
  /** La sortie n'existe qu'à partir de ce geste, et le lieu ne passe jamais par l'adresse. */
  const prepare = async ({ place, source }: Chosen) => {
    if (busy.current) return;
    busy.current = true;
    setSaving(true);
    setUnsaved(false);
    const draft = newDraft(
      { kind: "lieu", name: place.name.slice(0, PLACE_NAME_MAX), where: place.where, lat: place.lat, lng: place.lng, zoom: place.zoom, source, url: null },
      new Date(),
      newOutingId(),
    );
    try {
      await writeOuting(draft, null);
    } catch (error) {
      console.warn("Sortie non enregistrée", error);
      busy.current = false;
      setSaving(false);
      setUnsaved(true);
      return;
    }
    router.push(prepHref("lieu", draft.id));
  };

  const notices = [
    basemap.reason === "unavailable" ? fr.fallback.unavailable : "",
    terrainDown ? t.terrainDown : "",
    dataError ? t.dataDown : "",
  ].filter(Boolean);

  return (
    <div
      ref={root}
      className="map-area carte-simple" data-status={status} data-map-size={size} {...mapData({ view, mode: relief.mode })}
    >
      {intro}
      {status === "no-webgl" ? (
        <p className="map-fallback">{t.noWebgl}</p>
      ) : (
        <MapCanvas
          styleInput={styleInput} initialView={initialView} rotation={threeD} cursor={null} place={marked} weatherPoint={null} huts={NONE} onHut={noop}
          onApi={onApi} onStatus={setStatus} onView={onView} onTile={(service, ok) => (service === "ign" ? onIgn(ok ? "tile-ok" : "tile-error") : relief.onTile(service, ok))}
          onDataError={() => setDataError(true)} onOverlayError={noop} onWeatherError={noop} onTrackPoint={noop} drawing={false} onPick={noop} compactCredit={!wide}
        />
      )}
      <div className="carte-dessus">
        <div ref={bar} className="carte-bandeau">
          {PLACE_SEARCH_ENABLED && <PlaceSearch onPick={pick} />}
          {notices.map((notice) => <p key={notice} role="status" className="notice notice-warn">{notice}</p>)}
        </div>
        {status !== "no-webgl" && (
          <div className="carte-barre">
            <MapBar
              size={size} onSize={setSize}
              options={{
                api, ready: status === "ready", view, mode: relief.mode, onMode: relief.choose, refused: relief.refused,
                home: () => (chosen ? { center: [chosen.place.lng, chosen.place.lat], zoom: chosen.place.zoom } : massifHome.current ?? CARTE_VIEW),
              }}
            />
          </div>
        )}
        {status === "ready" && size !== "hidden" && (
          <div className="carte-zoom">
            <button type="button" className="button button-rond map-control" onClick={() => api.current?.zoomBy(1)} aria-label={t.zoomIn}><Icon name="plus" /></button>
            <button type="button" className="button button-rond map-control" onClick={() => api.current?.zoomBy(-1)} aria-label={t.zoomOut}><Icon name="minus" /></button>
          </div>
        )}
        {chosen && (
          <section ref={card} className="carte-lieu" aria-label={t.chosenRegion}>
            <h2 ref={heading} tabIndex={-1}>{chosen.place.name}</h2>
            <p className="hint">{[chosen.place.kind, chosen.place.where].filter(Boolean).join(" · ")}</p>
            <p className="hint">{fr.prepare.place.source(fr.prepare.place.sources[chosen.source])}</p>
            {unsaved && <p role="alert" className="field-error">{t.unsaved}</p>}
            <div className="carte-actions">
              <button type="button" className="button button-primary" data-tone="valide" disabled={saving} onClick={() => void prepare(chosen)}>{t.prepare}</button>
              <button type="button" className="button" onClick={close}>{t.close}</button>
            </div>
          </section>
        )}
      </div>
      <p role="status" className="sr-only">{chosen ? t.chosen(chosen.place.name) : ""}</p>
      <Suspense>
        <MassifUrl ready={status === "ready"} onMassif={(massif) => {
          massifHome.current = { center: massif.center, zoom: massif.zoom };
          api.current?.flyTo(massif.center, massif.zoom);
        }} />
      </Suspense>
    </div>
  );
}
