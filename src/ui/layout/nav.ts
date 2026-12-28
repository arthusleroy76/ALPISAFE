export type NavId = "carte" | "preparer" | "meteo" | "refuges" | "marketplace" | "sources" | "securite" | "compte";
/** `short` : début du libellé, seul visible sur un petit écran ; le reste reste lu par les lecteurs d'écran. */
export type NavItem = { id: NavId; label: string; href: string; short?: string };

/** Les entrées mises en avant. Un onglet n'est proposé que s'il mène à quelque chose. */
export function mainNav(weatherEnabled: boolean, catalogueEnabled: boolean): NavItem[] {
  return [
    { id: "carte", label: "Carte", href: "/fr/carte" },
    { id: "preparer", label: "Préparer une sortie", short: "Préparer", href: "/fr/preparer" },
    ...(weatherEnabled ? [{ id: "meteo" as const, label: "Météo", href: "/fr/meteo" }] : []),
    ...(catalogueEnabled ? [{ id: "refuges" as const, label: "Refuges & Abris", short: "Refuges", href: "/fr/refuges" }] : []),
    { id: "marketplace", label: "Marketplace", href: "/fr/marketplace" },
  ];
}

/** Le lien « Compte » ne s'ajoute que si les comptes sont allumés (`providers.accounts.enabled`). */
export function infoNav(accountsEnabled: boolean): NavItem[] {
  return [
    { id: "sources", label: "Sources", href: "/fr/sources" },
    { id: "securite", label: "Sécurité", href: "/fr/securite" },
    ...(accountsEnabled ? [{ id: "compte" as const, label: "Compte", href: "/fr/compte" }] : []),
  ];
}

const PAGES: Record<string, NavId> = { "/fr/marketplace": "marketplace", "/fr/refuges": "refuges", "/fr/sources": "sources", "/fr/securite": "securite", "/fr/compte": "compte" };

/** Entrée à signaler comme courante. Dans les outils de la carte, elle dépend de l'onglet du panneau. */
export function currentNavId(pathname: string, panel: string | null): NavId | null {
  if (pathname.startsWith("/fr/preparer") || pathname === "/fr/sorties") return "preparer";
  if (pathname === "/fr/meteo" || pathname.startsWith("/fr/meteo/")) return "meteo";
  if (pathname === "/fr/carte") return "carte";
  if (pathname !== "/fr/carte/outils") return PAGES[pathname] ?? null;
  return panel === "sortie" ? "preparer" : "carte";
}
