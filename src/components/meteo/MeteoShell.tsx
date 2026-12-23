"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { createContext, useContext, useState, type ReactNode } from "react";
import { useWeather, type Weather } from "@/components/map/useWeather";
import { panelHref } from "@/domain/map/panel-tab";
import type { PrepPlace } from "@/domain/prepare/prep";
import { meteoTexts as t } from "@/i18n/fr-meteo";
import { PlacePicker } from "./PlacePicker";

export type MeteoPlace = Pick<PrepPlace, "kind" | "name" | "lat" | "lng">;

const Context = createContext<{ place: MeteoPlace | null; weather: Weather } | null>(null);
export const useMeteo = () => useContext(Context)!;

const PAGES = Object.values(t.pages);

/** Le lieu et la prévision vivent ici : ils survivent au changement de catégorie. Rien n'est gardé après la page. */
export function MeteoShell({ children }: { children: ReactNode }) {
  const [place, setPlace] = useState<MeteoPlace | null>(null);
  const weather = useWeather();
  const pathname = usePathname();
  const page = PAGES.find((item) => item.path === pathname) ?? t.pages.meteo;
  const choose = (next: MeteoPlace) => {
    setPlace(next);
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
          <PlacePicker place={place} onPick={choose} />
          <nav className="meteo-categories" aria-label={t.categories}>
            {PAGES.map((item) => (
              <Link key={item.path} href={item.path} aria-current={item.path === pathname ? "page" : undefined}>{item.nav}</Link>
            ))}
          </nav>
          {children}
          {/* Sans préchargement : la carte est lourde, et rien n'est écrit du lieu dans son adresse. */}
          <p><Link className="button" href={panelHref("meteo")} prefetch={false}>{t.openMap}</Link></p>
        </div>
      </div>
    </Context>
  );
}
