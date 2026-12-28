import { notFound } from "next/navigation";
import { MeteoShell } from "@/features/meteo-avalanches/meteo/composants/MeteoShell";
import { webcamsConfigured } from "@/features/webcams/donnees/webcams-server";
import { SiteFooter } from "@/ui/layout/SiteFooter";
import { providers } from "@/shared/providers";
import "@/features/preparation-sorties/preparer.css";

export default function MeteoLayout({ children }: LayoutProps<"/[lang]/meteo">) {
  if (!providers.weather.enabled) notFound();
  return (
    <>
      <MeteoShell webcams={webcamsConfigured}>{children}</MeteoShell>
      <SiteFooter />
    </>
  );
}
