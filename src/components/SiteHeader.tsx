import { infoNav, mainNav } from "@/domain/nav";
import { providers } from "@/providers";
import { NavLinks } from "./NavLinks";
import { NightMarker } from "./NightMarker";
import { ThemeToggle } from "./ThemeToggle";
import { IntentLink } from "./ui/IntentLink";

export function SiteHeader() {
  return (
    <header className="site-header">
      <IntentLink href="/fr" className="wordmark">AlpiSafe</IntentLink>
      <nav aria-label="Navigation principale" className="nav-main">
        <NavLinks items={mainNav(providers.weather.enabled)} />
      </nav>
      <nav aria-label="Informations" className="nav-info">
        <NavLinks items={infoNav(providers.accounts.enabled)} />
      </nav>
      <ThemeToggle />
      <NightMarker />
    </header>
  );
}
