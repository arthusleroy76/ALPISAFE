import Link from "next/link";
import { NavLink } from "./NavLink";
import { NightMarker } from "./NightMarker";
import { ThemeToggle } from "./ThemeToggle";

export function SiteHeader() {
  return (
    <header className="site-header">
      <Link href="/fr" className="wordmark">AlpiSafe</Link>
      <nav aria-label="Navigation principale">
        <ul>
          <li><NavLink href="/fr/carte">Carte</NavLink></li>
          <li><NavLink href="/fr/sources">Sources</NavLink></li>
          <li><NavLink href="/fr/securite">Sécurité</NavLink></li>
        </ul>
      </nav>
      <ThemeToggle />
      <NightMarker />
    </header>
  );
}
