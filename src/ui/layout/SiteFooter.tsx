import Link from "next/link";
import { mainNav } from "@/ui/layout/nav";
import { toolPages } from "@/ui/layout/outils";
import { providers, waterAvailable } from "@/shared/providers";

/** Pied de page en petits blocs : ce qu'est AlpiSafe, ses pages, ses sources. */
export function SiteFooter({ className, prefetch }: {
  className?: string;
  /** `false` : une page courte, faite pour le terrain, ne télécharge pas d'avance les pages du pied. */
  prefetch?: boolean;
} = {}) {
  const about = [
    { href: "/fr/sources", label: "Sources et données" },
    { href: "/fr/securite", label: "Sécurité et limites" },
    { href: "/fr/outils", label: "Tous les outils" },
    ...toolPages({ weather: providers.weather.enabled, refuges: providers.refuges.enabled, conditions: waterAvailable || providers.weather.enabled }).map(({ path, label }) => ({ href: path, label })),
    { href: "/fr/comment-c-est-fait", label: "Comment c’est fait", prefetch: false },
    { href: "/fr/mentions-legales", label: "Mentions légales" },
  ];
  return (
    <footer className={className ? `site-footer ${className}` : "site-footer"}>
      <div>
        <p>
          <b>AlpiSafe</b>
          Prototype gratuit, {providers.accounts.enabled ? "compte facultatif" : "sans compte"}. Il aide à préparer une sortie : il ne remplace ni l’expérience, ni un guide, ni les bulletins officiels, ni tes décisions sur le terrain.
        </p>
        <nav aria-label="Pages du site">
          <ul>
            {mainNav(providers.weather.enabled, providers.catalogue.enabled).map(({ id, href, label }) => (
              <li key={id}><Link href={href} prefetch={prefetch}>{label}</Link></li>
            ))}
            <li><Link href="/fr/sorties" prefetch={false}>Mes préparations</Link></li>
          </ul>
        </nav>
        <nav aria-label="À propos">
          <ul>
            {about.map(({ href, label, ...own }) => (
              <li key={href}><Link href={href} prefetch={"prefetch" in own ? own.prefetch : prefetch}>{label}</Link></li>
            ))}
          </ul>
        </nav>
        <p>Cartes et données : contributeurs OpenStreetMap, IGN, Mapterhorn et les autres services listés dans « Sources et données ».</p>
      </div>
    </footer>
  );
}
