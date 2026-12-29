"use client";

import dynamic from "next/dynamic";
import { useState } from "react";
import { AvalancheBulletin } from "./AvalancheBulletin";
import { VigilanceFold } from "@/features/vigilances/composants/VigilanceFold";
import { ObservationEntry } from "@/features/communaute/composants/ObservationEntry";
import { useAvalanche } from "./useAvalanche";
import { useFrenchAvalanche } from "./useFrenchAvalanche";
import { boxIncidentRegions } from "@/features/meteo-avalanches/avalanches/logique/incidents";
import { providers } from "@/shared/providers";
import { ElsewhereLinks, ElsewhereStatus } from "@/features/preparation-sorties/composants/atelier/ElsewhereSection";
import { useElsewhere } from "@/features/preparation-sorties/composants/atelier/useElsewhere";
import { elsewhereTexts } from "@/shared/i18n/fr-elsewhere";
import { meteoTexts as t } from "@/shared/i18n/fr-meteo";
import { fetchEuregioBulletin } from "@/features/meteo-avalanches/avalanches/donnees/avalanche";
import { useMeteo, type MeteoPlace } from "@/features/meteo-avalanches/meteo/composants/MeteoShell";
import { OutingLinks } from "@/features/meteo-avalanches/meteo/composants/OutingLinks";

const ObservedAvalanches = dynamic(() => import("./ObservedAvalanches"), { loading: () => null });

function Bulletin({ place, braAvailable }: { place: MeteoPlace | null; braAvailable: boolean }) {
  const slf = useAvalanche();
  const euregio = useAvalanche(fetchEuregioBulletin);
  const french = useFrenchAvalanche(place);
  return (
    <div className="meteo-bulletin">
      <AvalancheBulletin point={place && { lat: place.lat, lng: place.lng }} slf={slf} euregio={euregio} french={braAvailable ? french : null} noPoint={t.bulletinNoPlace} titleClass="sr-only" />
    </div>
  );
}

/** Relevés d'avalanches et d'accidents, chez leurs auteurs : aucune licence ne permet de les reprendre ici. */
function PastAvalanches({ place }: { place: MeteoPlace }) {
  const [opened, setOpened] = useState(false);
  const found = useElsewhere(opened ? { lat: place.lat, lng: place.lng } : null);
  const links = found?.groups.find((group) => group.need === "past")?.links;
  return (
    <details className="prep-hourly" data-testid="past-avalanches" onToggle={(event) => event.currentTarget.open && setOpened(true)}>
      <summary>{elsewhereTexts.needs.past}</summary>
      <div className="stack meteo-stories">
        <ElsewhereStatus found={found} failed={elsewhereTexts.pastFailed} />
        {links && (
          <>
            <p className="hint">{elsewhereTexts.pastLimit}</p>
            <ElsewhereLinks links={links} />
          </>
        )}
        {found?.status === "ready" && !links && <p className="hint">{elsewhereTexts.missing(elsewhereTexts.needs.past)}</p>}
      </div>
    </details>
  );
}

export function AvalancheView({ braAvailable }: { braAvailable: boolean }) {
  const { place } = useMeteo();
  return (
    <>
      <Bulletin key={place ? `${place.lat},${place.lng}` : ""} place={place} braAvailable={braAvailable} />
      {place && <VigilanceFold key={`vigilances-${place.lat},${place.lng}`} point={place} />}
      {/* Le centre d'un massif n'est pas un lieu d'observation : il n'est pas proposé au formulaire. */}
      <ObservationEntry point={place?.kind === "massif" ? null : place} recall={place && { kind: "point", point: place }} />
      {place && providers.incidents.enabled && boxIncidentRegions(place).length > 0 && <ObservedAvalanches key={`${place.lat},${place.lng}`} point={place} />}
      {place && <PastAvalanches place={place} />}
      <OutingLinks id="meteo-keep-title" title={t.bulletinTitle} label={t.bulletinIn} empty={t.bulletinNew} />
    </>
  );
}
