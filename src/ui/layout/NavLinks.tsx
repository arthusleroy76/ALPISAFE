"use client";

import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { Suspense } from "react";
import { PANEL_PARAM, PANEL_SHOW_EVENT, parsePanelTab } from "@/features/carte/logique/panel-tab";
import { currentNavId, type NavItem } from "@/ui/layout/nav";
import { providers } from "@/shared/providers";

function List({ items, current }: { items: NavItem[]; current: string | null }) {
  return (
    <ul>
      {items.map(({ id, label, short, href }) => (
        <li key={id}>
          {/* Sans préchargement : les onglets restent dans l'en-tête de chaque page, et précharger la Carte (lourde : GPX, météo, pentes) y ajouterait son poids même sur une page qui n'en a pas besoin. */}
          <Link href={href} prefetch={false} aria-current={current === id ? "page" : undefined} onClick={current === id ? () => window.dispatchEvent(new Event(PANEL_SHOW_EVENT)) : undefined}>
            {/* Un seul bloc de texte : séparés, les deux morceaux perdraient l'espace dans le lien en `flex`. */}
            {short ? <span>{short}<span className="nav-rest">{label.slice(short.length)}</span></span> : label}
          </Link>
        </li>
      ))}
    </ul>
  );
}

function CurrentList({ items }: { items: NavItem[] }) {
  const params = useSearchParams();
  const panel = parsePanelTab(params.get(PANEL_PARAM), providers.weather.enabled);
  return <List items={items} current={currentNavId(usePathname(), panel)} />;
}

/** Avant que l'adresse complète soit lue (et sans JavaScript), la page suffit presque toujours : la place du point est gardée, les libellés ne bougent pas au chargement. Seuls les outils de la carte dépendent du volet ouvert. */
function FirstList({ items }: { items: NavItem[] }) {
  const pathname = usePathname();
  return <List items={items} current={pathname === "/fr/carte/outils" ? null : currentNavId(pathname, null)} />;
}

export function NavLinks({ items }: { items: NavItem[] }) {
  return (
    <Suspense fallback={<FirstList items={items} />}>
      <CurrentList items={items} />
    </Suspense>
  );
}
