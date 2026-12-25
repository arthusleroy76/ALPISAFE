"use client";

import { AvalancheBulletin } from "./AvalancheBulletin";
import { useAvalanche } from "./useAvalanche";
import { useFrenchAvalanche } from "./useFrenchAvalanche";
import { meteoTexts as t } from "@/shared/i18n/fr-meteo";
import { fetchEuregioBulletin } from "@/features/meteo-avalanches/avalanches/donnees/avalanche";
import { useMeteo, type MeteoPlace } from "@/features/meteo-avalanches/meteo/composants/MeteoShell";
import { OutingLinks } from "@/features/meteo-avalanches/meteo/composants/OutingLinks";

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

export function AvalancheView({ braAvailable }: { braAvailable: boolean }) {
  const { place } = useMeteo();
  return (
    <>
      <Bulletin key={place ? `${place.lat},${place.lng}` : ""} place={place} braAvailable={braAvailable} />
      <OutingLinks id="meteo-keep-title" title={t.bulletinTitle} label={t.bulletinIn} empty={t.bulletinNew} />
    </>
  );
}
