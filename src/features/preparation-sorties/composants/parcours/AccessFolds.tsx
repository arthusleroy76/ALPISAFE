"use client";

/** Sous « Accès » : cinq blocs fermés. Le code de chacun part à sa première ouverture, la recherche à son bouton. */
import dynamic from "next/dynamic";
import { useEffect, useState, type ReactNode } from "react";
import type { SearchFrom } from "@/features/parkings/logique/search-point";
import type { ParsedGpx } from "@/shared/gpx/types";
import { organisationTexts } from "@/shared/i18n/fr-organisation";
import { frSkiStep } from "@/shared/i18n/fr-ski-etape";
import { providers } from "@/shared/providers";
import type { SkiOnMap } from "./SkiNearbyBody";
import type { MapMark } from "./usePrepMap";
import "./nearby.css";

const t = organisationTexts;

/** Sans ce repli, un code introuvable (réseau coupé) ferait tomber toute l'étape. */
const missing = (text: string) => function Missing() {
  return <p role="alert" className="notice notice-warn">{text}</p>;
};
const loading = () => <p role="status" className="hint">{t.parkingsLoading}</p>;
const NearbyTransport = dynamic(() => import("./NearbyTransport").catch(() => ({ default: missing(t.parkingsMissing) })), { loading });
const RoadsBody = dynamic(() => import("./RoadsNearbyBody").catch(() => ({ default: missing(t.routesMissing) })), { loading });
const ZonesBody = dynamic(() => import("./ZonesNearbyBody").catch(() => ({ default: missing(t.zonesMissing) })), { loading });
const ClosuresBody = dynamic(() => import("./ClosuresNearbyBody").catch(() => ({ default: missing(t.closuresMissing) })), { loading });
const SkiBody = dynamic(() => import("./SkiNearbyBody").catch(() => ({ default: missing(frSkiStep.missing) })), { loading });

function Fold({ bloc, title, children }: { bloc: string; title: string; children: ReactNode }) {
  // Le contenu reste monté une fois ouvert : replier ne perd pas les réponses.
  const [opened, setOpened] = useState(false);
  return (
    <details className="prep-nearby" data-bloc={bloc} onToggle={(event) => event.currentTarget.open && setOpened(true)}>
      <summary>{title}</summary>
      {opened && children}
    </details>
  );
}

/**
 * Le contour de la Suisse n'est chargé qu'ici, après l'étape. `key` désigne la trace et le lieu : une relecture
 * de la même trace ne fait pas disparaître le bloc, ni la réponse qu'il montre.
 */
function useSwiss(key: string | null, place: { lat: number; lng: number }, track: ParsedGpx | null): boolean {
  const [known, setKnown] = useState<{ key: string; shown: boolean } | null>(null);
  const { lat, lng } = place;
  const segments = track?.segments ?? null;
  useEffect(() => {
    if (key === null) return;
    let live = true;
    import("@/features/preparation-sorties/logique/parcours/swiss-access").then(
      ({ concernsSwitzerland }) => live && setKnown({ key, shown: concernsSwitzerland({ lat, lng }, segments) }),
      // Faute de savoir, le bloc est montré : son contenu dira ce qui n'a pas chargé.
      (error) => {
        console.warn("Contour de la Suisse non chargé", error);
        if (live) setKnown({ key, shown: true });
      },
    );
    return () => {
      live = false;
    };
  }, [key, lat, lng, segments]);
  return known !== null && known.key === key && known.shown;
}

export type Access = {
  from: SearchFrom;
  place: { lat: number; lng: number };
  /** Le texte de la trace jointe, `null` sans trace. */
  text: string | null;
  /** La trace lue, `null` sans trace, avant sa lecture ou si elle est illisible. */
  track: ParsedGpx | null;
  unreadable: boolean;
  /** La page Lieu, recherche ouverte. */
  placeHref: string;
  outingDate: string;
  onMark: (mark: MapMark) => void;
  /** Change avec le lieu, le point ou la trace : la réponse des domaines ne leur survit pas. */
  searchKey: string;
  ski: SkiOnMap;
};

export function AccessFolds({ from, place, text, track, unreadable, placeHref, outingDate, onMark, searchKey, ski }: Access) {
  const waiting = from.kind === "waiting";
  const point = from.kind === "waiting" ? "" : `${from.kind}-${from.point.lat},${from.point.lng}`;
  // La trace ne sert que si la recherche en part : sinon le lieu décide.
  const followed = from.kind === "start" ? track : null;
  const swiss = useSwiss(providers.routes.ch.enabled && !waiting ? `${place.lat},${place.lng}|${text ?? ""}` : null, place, followed);
  const reading = <p role="status" className="hint">{t.parkingsReading}</p>;
  return (
    <>
      {providers.routes.osm.enabled && (
        <Fold bloc="transports" title={t.parkings}>
          {from.kind === "waiting" ? reading : <NearbyTransport key={point} from={from} placeHref={placeHref} outingDate={outingDate} onMark={onMark} />}
        </Fold>
      )}
      <Fold bloc="routes" title={t.routes}>
        {from.kind === "waiting" ? reading : <RoadsBody key={point} from={from} placeHref={placeHref} />}
      </Fold>
      <Fold bloc="zones" title={t.zones}>
        {waiting ? reading : <ZonesBody key={followed ? text : `sans-${point}`} segments={followed?.segments ?? null} unreadable={unreadable} placeHref={placeHref} onMark={onMark} />}
      </Fold>
      {swiss && (
        <Fold bloc="fermetures" title={t.closures}>
          <ClosuresBody key={followed ? text : `sans-${point}`} track={followed} unreadable={unreadable} placeHref={placeHref} />
        </Fold>
      )}
      {providers.routes.osm.enabled && (
        <Fold bloc="ski" title={frSkiStep.title}>
          {from.kind === "waiting" ? reading : <SkiBody key={searchKey} from={from} placeHref={placeHref} {...ski} />}
        </Fold>
      )}
    </>
  );
}
