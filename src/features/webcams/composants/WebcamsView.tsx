"use client";

import { useMeteo, type MeteoPlace } from "@/features/meteo-avalanches/meteo/composants/MeteoShell";
import { meteoTexts as t } from "@/shared/i18n/fr-meteo";
import { placeWebcamTexts } from "@/shared/i18n/fr-webcams";
import { useWebcams } from "./useWebcams";
import { WebcamsSection } from "./WebcamsSection";

function PlaceWebcams({ place }: { place: MeteoPlace }) {
  const webcams = useWebcams();
  const texts = placeWebcamTexts(place);
  return (
    <section className="stack" aria-label={texts.title}>
      <WebcamsSection webcams={webcams} center={place} texts={texts} />
    </section>
  );
}

export function WebcamsView() {
  const { place } = useMeteo();
  if (!place) return <p className="prep-none">{t.noPlace}</p>;
  // La clé recrée la section : les résultats et les réponses en retard d'un ancien lieu disparaissent avec elle.
  return <PlaceWebcams key={`${place.kind} ${place.name} ${place.lat} ${place.lng}`} place={place} />;
}
