import Link from "next/link";
import { mainNav } from "@/domain/nav";
import { providers } from "@/providers";

/** Pied de page en petits blocs : ce qu'est AlpiSafe, ses pages, ses sources. */
export function SiteFooter({ className }: { className?: string } = {}) {
  const about = [
    { href: "/fr/sources", label: "Sources et données" },
    { href: "/fr/securite", label: "Sécurité et limites" },
    { href: "/fr/outils/gpx", label: "Lire une trace GPX" },
    ...(providers.weather.enabled ? [{ href: "/fr/outils/meteo-montagne", label: "Préparer la météo d’une sortie" }] : []),
    ...(providers.refuges.enabled ? [{ href: "/fr/outils/refuges", label: "Trouver un refuge" }] : []),
    { href: "/fr/outils/sac-et-checklist", label: "Préparer son sac et sa checklist" },
    { href: "/fr/mentions-legales", label: "Mentions légales" },
  ];
  return (
    <footer className={className ? `site-footer ${className}` : "site-footer"}>
      <div>
        <p>
          <b>AlpiSafe</b>
          Prototype gratuit, sans compte. Il aide à préparer une sortie : il ne remplace ni l’expérience, ni un guide, ni les bulletins officiels, ni tes décisions sur le terrain.
        </p>
        <nav aria-label="Pages du site">
          <ul>
            {mainNav(providers.weather.enabled).map(({ id, href, label }) => (
              <li key={id}><Link href={href}>{label}</Link></li>
            ))}
          </ul>
        </nav>
        <nav aria-label="À propos">
          <ul>
            {about.map(({ href, label }) => (
              <li key={href}><Link href={href}>{label}</Link></li>
            ))}
          </ul>
        </nav>
        <p>Cartes et données : contributeurs OpenStreetMap, IGN, Mapterhorn et les autres services listés dans « Sources et données ».</p>
      </div>
    </footer>
  );
}
