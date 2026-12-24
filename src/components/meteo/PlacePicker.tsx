"use client";

import { useState } from "react";
import { PLACE_SEARCH_ENABLED, PlaceSearch } from "@/components/PlaceSearch";
import { MASSIFS } from "@/content/massifs";
import { PLACE_NAME_MAX } from "@/domain/prepare/prep";
import type { Place } from "@/domain/search/places";
import { meteoTexts as t } from "@/i18n/fr-meteo";
import type { MeteoPlace } from "./MeteoShell";

export function PlacePicker({ place, onPick }: { place: MeteoPlace | null; onPick: (place: MeteoPlace) => void }) {
  const [changing, setChanging] = useState(false);
  const pick = (next: MeteoPlace) => {
    setChanging(false);
    onPick(next);
  };
  const found = (at: Place) => pick({ kind: "lieu", name: at.name.slice(0, PLACE_NAME_MAX), lat: at.lat, lng: at.lng });
  const massif = (slug: string) => {
    const found = MASSIFS.find((item) => item.slug === slug);
    if (found) pick({ kind: "massif", name: found.name, lng: found.center[0], lat: found.center[1] });
  };

  return (
    <div className="stack meteo-place">
      {place && (
        <div className="meteo-chosen">
          <h2>{t.place(place.name)}</h2>
          {!changing && <button type="button" className="prep-link" onClick={() => setChanging(true)}>{t.changePlace}</button>}
        </div>
      )}
      {(!place || changing) && (
        <>
          {PLACE_SEARCH_ENABLED && <PlaceSearch onPick={found} />}
          <div className="field">
            <label>
              {t.massif}
              <select value="" onChange={(event) => massif(event.target.value)}>
                <option value="">{t.chooseMassif}</option>
                {MASSIFS.map((item) => <option key={item.slug} value={item.slug}>{item.name}</option>)}
              </select>
            </label>
          </div>
        </>
      )}
    </div>
  );
}
