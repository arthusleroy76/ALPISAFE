import { notFound } from "next/navigation";
import { MeteoShell } from "@/components/meteo/MeteoShell";
import { SiteFooter } from "@/components/SiteFooter";
import { providers } from "@/providers";
import "../preparer/preparer.css";

export default function MeteoLayout({ children }: LayoutProps<"/[lang]/meteo">) {
  if (!providers.weather.enabled) notFound();
  return (
    <>
      <MeteoShell>{children}</MeteoShell>
      <SiteFooter />
    </>
  );
}
