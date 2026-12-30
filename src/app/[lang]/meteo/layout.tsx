import { notFound } from "next/navigation";
import { MeteoShell } from "@/features/meteo-avalanches/meteo/composants/MeteoShell";
import { availableWeatherLayers } from "@/features/meteo-avalanches/meteo/logique/layer-state";
import { braConfigured } from "@/features/meteo-avalanches/avalanches/donnees/bra-server";
import { webcamsConfigured } from "@/features/webcams/donnees/webcams-server";
import { SiteFooter } from "@/ui/layout/SiteFooter";
import { providers } from "@/shared/providers";
import "@/features/preparation-sorties/preparer.css";

export default function MeteoLayout({ children }: LayoutProps<"/[lang]/meteo">) {
  if (!providers.weather.enabled) notFound();
  return (
    <>
      <MeteoShell webcams={webcamsConfigured} maps={availableWeatherLayers(providers).length > 0} bera={braConfigured}>{children}</MeteoShell>
      <SiteFooter />
    </>
  );
}
