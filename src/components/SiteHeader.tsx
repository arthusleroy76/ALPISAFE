import Link from "next/link";
import { INFO_NAV, mainNav } from "@/domain/nav";
import { providers } from "@/providers";
import { NavLinks } from "./NavLinks";
import { NightMarker } from "./NightMarker";
import { ThemeToggle } from "./ThemeToggle";

export function SiteHeader() {
  return (
    <header className="site-header">
      <Link href="/fr" className="wordmark">AlpiSafe</Link>
      <nav aria-label="Navigation principale" className="nav-main">
        <NavLinks items={mainNav(providers.weather.enabled)} />
      </nav>
      <nav aria-label="Informations" className="nav-info">
        <NavLinks items={INFO_NAV} />
      </nav>
      <ThemeToggle />
      <NightMarker />
    </header>
  );
}
