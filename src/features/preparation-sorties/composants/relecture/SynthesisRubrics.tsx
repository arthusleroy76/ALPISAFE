"use client";

/** Sommaire de la synthèse et rubriques à la demande : les blocs de l'onglet Sortie, avec les mêmes états. */
import dynamic from "next/dynamic";
import { useEffect, useState, type ReactNode } from "react";
import { findAreas } from "@/features/preparation-sorties/donnees/elsewhere-contour";
import type { Parkings } from "@/features/parkings/composants/useParkings";
import type { Parking, Start } from "@/features/parkings/logique/parkings";
import type { RoadsNearby } from "@/features/routes-et-cols/composants/useRoads";
import type { Zones } from "@/features/zones-protegees/composants/useZones";
import type { TouchedZone } from "@/features/zones-protegees/logique/zones";
import type { LoadedTrack } from "@/features/preparation-sorties/composants/trace/GpxPanel";
import { parkingsRubric, roadsRubric, zonesRubric, type Rubric as State } from "@/features/preparation-sorties/logique/sortie/nearby";
import { useNow } from "@/shared/hooks/useNow";
import { synthesisTexts } from "@/shared/i18n/synthesis";
import "./synthesis.css";

const t = synthesisTexts.nearby;

/** Sans ce repli, un code introuvable (réseau coupé) ferait tomber toute la page. */
const Missing = () => <p role="alert" className="notice">{t.notLoaded}</p>;
const loading = () => <p role="status" className="hint">{synthesisTexts.offSnowLoading}</p>;
const ParkingsSection = dynamic(() => import("@/features/parkings/composants/ParkingsSection").catch(() => ({ default: Missing })), { loading });
const RoutesSection = dynamic(() => import("@/features/routes-et-cols/composants/RoutesSection").catch(() => ({ default: Missing })), { loading });
const ZonesSection = dynamic(() => import("@/features/zones-protegees/composants/ZonesSection").catch(() => ({ default: Missing })), { loading });

/** Ce que la carte garde : les recherches, les rubriques ouvertes et le repère posé. */
export type SynthesisNearby = {
  /** `null` sans source de parkings. */
  parkings: Parkings | null;
  outingDate: string;
  roads: RoadsNearby;
  zones: Zones;
  isOpen: (key: string) => boolean;
  toggle: (key: string) => void;
  onShowParking: (parking: Parking) => void;
  onShowZone: (zone: TouchedZone) => void;
  onUnmarkParking?: () => void;
  onUnmarkZone?: () => void;
};

export const headingId = (key: string) => `synthesis-at-${key}`;

export function Disclosure({ id, title, summary, open, onToggle, testId, children }: {
  id: string; title: string; summary?: string; open: boolean; onToggle: () => void; testId: string; children: ReactNode;
}) {
  return (
    <section className="stack" data-testid={testId}>
      <h3 id={headingId(id)} tabIndex={-1}>
        <button type="button" className="synthesis-toggle" aria-expanded={open} aria-controls={`synthesis-in-${id}`} onClick={onToggle}>
          <span>{title}</span>
          {summary && <span className="synthesis-summary">{summary}</span>}
        </button>
      </h3>
      <div id={`synthesis-in-${id}`} className="stack synthesis-body" hidden={!open}>{children}</div>
    </section>
  );
}

export type NearbyRubric = State & { key: "parkings" | "roads" | "zones"; content: () => ReactNode };

/** Assez pour repérer un passage de frontière sans relire les limites à chacun des milliers de points d'une trace. */
const SAMPLES = 30;

/** Les zones administratives du départ puis de points répartis sur la trace, lues après une première recherche. */
function useAreas(segments: LoadedTrack["gpx"]["segments"], wanted: boolean) {
  const [read, setRead] = useState<{ segments: typeof segments; points: string[][] | null } | null>(null);
  useEffect(() => {
    if (!wanted) return;
    const points = segments.flatMap((segment) => segment.points);
    if (points.length === 0) return;
    const step = Math.ceil(points.length / SAMPLES);
    const sampled = points.filter((_, index) => index % step === 0 || index === points.length - 1);
    let live = true;
    void findAreas(sampled.map(({ lat, lon }) => ({ lat, lng: lon }))).then((found) => live && setRead({ segments, points: found }));
    return () => {
      live = false;
    };
  }, [segments, wanted]);
  return read?.segments === segments ? read.points : null;
}

/** Les rubriques que cette trace et les sources branchées permettent. */
export function useNearbyRubrics(track: LoadedTrack, nearby: SynthesisNearby): NearbyRubric[] {
  const now = useNow();
  const first = track.gpx.segments[0]?.points[0];
  const start: Start | null = first ? { lat: first.lat, lng: first.lon, ele: first.ele } : null;
  const { parkings, roads, zones } = nearby;
  const areas = useAreas(track.gpx.segments, roads.search.step === "found" || zones.search.step === "found");
  const rubrics: NearbyRubric[] = [];
  if (start && parkings) {
    rubrics.push({
      key: "parkings", ...parkingsRubric(parkings.search, parkings.stops.search, start),
      content: () => <ParkingsSection parkings={parkings} origin="start" point={start} outingDate={nearby.outingDate} onShow={nearby.onShowParking} onUnmark={nearby.onUnmarkParking} />,
    });
  }
  if (start) rubrics.push({ key: "roads", ...roadsRubric(roads.search, start, now, areas?.[0] ?? null), content: () => <RoutesSection roads={roads} point={start} /> });
  rubrics.push({
    key: "zones", ...zonesRubric(zones.search, track.gpx.segments, areas),
    content: () => <ZonesSection zones={zones} segments={track.gpx.segments} onShow={nearby.onShowZone} onUnmark={nearby.onUnmarkZone} />,
  });
  return rubrics;
}

export function Toc({ entries, onGo }: { entries: Array<{ key: string; label: string; state?: string }>; onGo: (key: string) => void }) {
  return (
    <nav aria-label={synthesisTexts.toc.label} className="synthesis-toc">
      <ul>
        {entries.map((entry) => (
          <li key={entry.key}>
            <button type="button" className="button button-quiet button-petit" onClick={() => onGo(entry.key)}>
              <span>{entry.label}</span>
              {entry.state && <small>{entry.state}</small>}
            </button>
          </li>
        ))}
      </ul>
    </nav>
  );
}
