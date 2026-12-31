"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { createContext, useContext, useRef, useState, type ReactNode } from "react";
import { flushSync } from "react-dom";
import { useCoverage } from "@/features/meteo-avalanches/avalanches/composants/useCoverage";
import { useWeather, type Weather } from "@/features/meteo-avalanches/meteo/composants/useWeather";
import type { PrepPlace } from "@/features/preparation-sorties/logique/parcours/prep";
import { meteoTexts as t } from "@/shared/i18n/fr-meteo";
import { PlacePicker } from "./PlacePicker";

export type MeteoPlace = Pick<PrepPlace, "kind" | "name" | "lat" | "lng">;

const Context = createContext<{ place: MeteoPlace | null; weather: Weather } | null>(null);
export const useMeteo = () => useContext(Context)!;

const PAGES = Object.values(t.pages);

/** Le lieu et la prévision vivent ici : ils survivent au changement de catégorie. Rien n'est gardé après la page. */
export function MeteoShell({ children, webcams, maps, bera }: { children: ReactNode; webcams: boolean; maps: boolean; bera: boolean }) {
  const [place, setPlace] = useState<MeteoPlace | null>(null);
  const weather = useWeather();
  const { coverage } = useCoverage(place);
  // Un lieu suivi par un autre service (SLF, Euregio, AINEVA, Aran) n’ouvre pas le BERA : l’entrée ne l’annonce plus.
  const opensBera = bera && (!place || coverage?.source === "france");
  const pathname = usePathname();
  const page = PAGES.find((item) => item.path === pathname) ?? t.pages.meteo;
  const title = useRef<HTMLHeadingElement>(null);
  const choose = (next: MeteoPlace) => {
    // Au premier choix le sélecteur est remonté : le titre n'existe qu'une fois le rendu fait.
    flushSync(() => setPlace(next));
    title.current?.focus();
    weather.choose({ lat: next.lat, lng: next.lng });
  };

  return (
    <Context value={{ place, weather }}>
      <div className="prep meteo-direct">
        <div className="prep-page">
          <header className="prep-head">
            <h1>{page.title}</h1>
            <p className="meteo-lede">{page.lede}</p>
          </header>
          {/* Une fois un lieu choisi, changer de catégorie referme la recherche : la réponse reste en haut. */}
          <PlacePicker key={place ? pathname : ""} place={place} onPick={choose} titleRef={title} />
          {/* `scroll={false}` : d'une catégorie à l'autre, la page reste où elle est ; `PageTop` la remonterait. */}
          <nav className="meteo-categories" aria-label={t.categories}>
            {PAGES.filter((item) => (webcams || item !== t.pages.webcams) && (maps || item !== t.pages.cartes)).map((item) => (
              <Link key={item.path} href={item.path} scroll={false} aria-current={item.path === pathname ? "page" : undefined}>{item === t.pages.avalanche && opensBera ? <span>{item.nav} <small>{t.bera}</small></span> : item.nav}</Link>
            ))}
          </nav>
          {children}
          {/* Sans préchargement : la carte est lourde, et rien n'est écrit du lieu dans son adresse. */}
        </div>
      </div>
    </Context>
  );
}
