"use client";

import { useEffect, useRef, useState, type Ref } from "react";
import { flushSync } from "react-dom";
import { PLACE_SEARCH_ENABLED, PlaceSearch } from "@/shared/recherche-lieux/PlaceSearch";
import { BRA_PLACES } from "@/features/meteo-avalanches/avalanches/donnees/bra-centres";
import { MASSIFS } from "@/features/massifs/massifs";
import { MASSIFS as BRA_MASSIFS } from "@/features/meteo-avalanches/avalanches/logique/bra";
import { PLACE_NAME_MAX } from "@/features/preparation-sorties/logique/parcours/prep";
import type { Place } from "@/shared/recherche-lieux/places";
import { frAvalanche } from "@/shared/i18n/fr-avalanche";
import { meteoTexts as t } from "@/shared/i18n/fr-meteo";
import type { MeteoPlace } from "./MeteoShell";

const ZONES = ["Alpes du Nord", "Alpes du Sud", "Pyrénées", "Corse"];
const BULLETIN = BRA_PLACES.map(({ id, value, center }) => {
  const { name, zone } = BRA_MASSIFS.find((massif) => massif.id === id)!;
  return { value, name, zone, center };
}).sort((a, b) => ZONES.indexOf(a.zone) - ZONES.indexOf(b.zone));
const OTHERS = MASSIFS.filter(({ slug }) => !BULLETIN.some((massif) => massif.value === slug))
  .map(({ slug, name, center }) => ({ value: slug, name, zone: frAvalanche.avalancheBulletin.otherMassifs, center }));
const CHOICES = [...BULLETIN, ...OTHERS];
const GROUPS = [...new Set(CHOICES.map((choice) => choice.zone))];

export function PlacePicker({ place, onPick, titleRef }: { place: MeteoPlace | null; onPick: (place: MeteoPlace) => void; titleRef: Ref<HTMLHeadingElement> }) {
  const [changing, setChanging] = useState(false);
  const toggle = useRef<HTMLButtonElement>(null);
  const fields = useRef<HTMLDivElement>(null);
  const list = useRef<HTMLSelectElement>(null);
  useEffect(() => {
    // Choisi avant l'arrivée des scripts, un massif reste affiché dans la liste sans que React l'ait su : l'événement est rejoué.
    // Après l'effet seulement : `onPick` rend tout de suite (flushSync), ce que React refuse pendant un effet.
    queueMicrotask(() => {
      if (list.current?.value) list.current.dispatchEvent(new Event("change", { bubbles: true }));
    });
  }, []);
  const toggleSearch = () => {
    flushSync(() => setChanging(!changing));
    // Le bouton reprend le focus explicitement : Safari ne le donne pas à un bouton cliqué.
    if (changing) toggle.current?.focus();
    else fields.current?.querySelector<HTMLElement>("input, select")?.focus();
  };
  const pick = (next: MeteoPlace) => {
    setChanging(false);
    onPick(next);
  };
  const found = (at: Place) => pick({ kind: "lieu", name: at.name.slice(0, PLACE_NAME_MAX), lat: at.lat, lng: at.lng });
  const massif = (value: string) => {
    const found = CHOICES.find((item) => item.value === value);
    if (found) pick({ kind: "massif", name: found.name, lng: found.center[0], lat: found.center[1] });
  };

  return (
    <div className="stack meteo-place">
      {place && (
        <div className="meteo-chosen">
          <h2 ref={titleRef} tabIndex={-1}>{t.place(place.name)}</h2>
          <button ref={toggle} type="button" className="prep-link" onClick={toggleSearch}>{changing ? t.cancelChange : t.changePlace}</button>
        </div>
      )}
      {(!place || changing) && (
        <div className="stack" ref={fields}>
          {PLACE_SEARCH_ENABLED && <PlaceSearch onPick={found} />}
          <div className="field">
            <label>
              {t.massif}
              <select ref={list} value="" onChange={(event) => massif(event.target.value)}>
                <option value="">{t.chooseMassif}</option>
                {GROUPS.map((group) => (
                  <optgroup key={group} label={group}>
                    {CHOICES.filter((item) => item.zone === group).map((item) => <option key={item.value} value={item.value}>{item.name}</option>)}
                  </optgroup>
                ))}
              </select>
            </label>
          </div>
        </div>
      )}
    </div>
  );
}
