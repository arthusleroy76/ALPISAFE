import { AllerAButton } from "@/features/aller-a/composants/AllerAButton";
import { frAllerA } from "@/shared/i18n/fr-aller-a";
import { infoNav, mainNav } from "@/ui/layout/nav";
import { providers } from "@/shared/providers";
import { NavLinks } from "./NavLinks";
import { NightMarker } from "./NightMarker";
import { ThemeToggle } from "@/ui/composants/ThemeToggle";
import { IntentLink } from "@/ui/composants/IntentLink";

export function SiteHeader() {
  return (
    <header className="site-header">
      <IntentLink href="/fr" className="wordmark">AlpiSafe</IntentLink>
      <nav aria-label="Navigation principale" className="nav-main">
        <NavLinks items={mainNav(providers.weather.enabled, providers.catalogue.enabled)} />
      </nav>
      <nav aria-label="Informations" className="nav-info">
        <NavLinks items={infoNav(providers.accounts.enabled)} />
      </nav>
      <AllerAButton label={frAllerA.button} />
      <ThemeToggle />
      <NightMarker />
    </header>
  );
}
