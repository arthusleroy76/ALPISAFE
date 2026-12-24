"use client";

import { AvalancheBulletin } from "@/components/map/AvalancheBulletin";
import { useAvalanche } from "@/components/map/useAvalanche";
import { useFrenchAvalanche } from "@/components/map/useFrenchAvalanche";
import { MASSIFS } from "@/domain/avalanche/bra";
import { meteoTexts as t } from "@/i18n/fr-meteo";
import { fetchEuregioBulletin } from "@/lib/avalanche";
import { useMeteo, type MeteoPlace } from "./MeteoShell";
import { OutingLinks } from "./OutingLinks";

function Bulletin({ place, braAvailable }: { place: MeteoPlace | null; braAvailable: boolean }) {
  const slf = useAvalanche();
  const euregio = useAvalanche(fetchEuregioBulletin);
  // Le lieu porte le nom d'un massif du bulletin : inutile de le choisir deux fois.
  const french = useFrenchAvalanche(place?.kind === "massif" ? MASSIFS.find((massif) => massif.name === place.name)?.id : null);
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
