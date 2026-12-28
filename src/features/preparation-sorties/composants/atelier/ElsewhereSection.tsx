"use client";

import Link from "next/link";
import { useState } from "react";
import { missingNeeds, type ElsewhereLink, type Need } from "@/features/preparation-sorties/logique/sortie/elsewhere";
import type { ParsedGpx } from "@/shared/gpx/types";
import type { Point } from "@/features/meteo-avalanches/meteo/logique/forecast";
import { elsewhereTexts as t } from "@/shared/i18n/fr-elsewhere";
import { useElsewhere } from "./useElsewhere";

/** Liens sortants par besoin, replié : un lien ne demande rien au site tant qu'on ne clique pas. */
export function ElsewhereSection({ gpx }: { gpx: ParsedGpx }) {
  const start = gpx.segments[0]?.points[0];
  return start ? <ElsewhereAt point={{ lat: start.lat, lng: start.lon }} /> : null;
}

/** Le même bloc pour un simple point ; `privacy` dit lequel part dans les liens marqués. */
export function ElsewhereAt({ point, privacy = t.privacy }: { point: Point; privacy?: string }) {
  const [opened, setOpened] = useState(false);
  const found = useElsewhere(opened ? point : null);
  const missing = found?.status === "ready" ? missingNeeds(found.groups) : [];
  return (
    <details className="more" data-testid="elsewhere" onToggle={(event) => {
      if (!event.currentTarget.open) return;
      setOpened(true);
      if (found?.status === "failed") found.retry();
    }}>
      <summary>{t.title}</summary>
      <div className="stack">
        <p className="hint">{t.intro}</p>
        <p className="hint">{privacy}</p>
        <ElsewhereStatus found={found} />
        <div>
          {found?.groups.map((group) => (
            <section key={group.need} aria-label={t.needs[group.need]}>
              <details className="more elsewhere-need">
                <summary><h3>{t.needs[group.need]} ({group.links.length})</h3></summary>
                {group.need === "past" && <p className="hint">{t.pastLimit}</p>}
                <ElsewhereLinks links={group.links} />
              </details>
            </section>
          ))}
        </div>
        {missing.length > 0 && <p className="hint">{t.missing(missing.map((need: Need) => t.needs[need]).join(", "))}</p>}
        <p>
          <Link className="elsewhere-all" href="/fr/outils/sites-de-montagne" target="_blank">{t.allSites}</Link>
        </p>
      </div>
    </details>
  );
}

/** Toujours montée, pour qu'un lecteur d'écran annonce le chargement, l'échec et la frontière. */
export function ElsewhereStatus({ found, failed = t.failed }: { found: ReturnType<typeof useElsewhere>; failed?: string }) {
  return (
    <div role="status">
      {found?.status === "loading" && <p className="hint">{t.loading}</p>}
      {found?.status === "failed" && <p className="notice notice-warn">{failed}</p>}
      {found?.nearBorder && <p className="hint">{t.nearBorder}</p>}
    </div>
  );
}

export function ElsewhereLinks({ links }: { links: ElsewhereLink[] }) {
  return (
    <ul>
      {links.map((link) => (
        <li key={link.id}>
          <a href={link.url} target="_blank" rel="noopener noreferrer">{t.sites[link.id].name}</a>
          {link.sendsPoint && <> (<span className="pill">{t.withPoint}</span>)</>} : {t.sites[link.id].what}
        </li>
      ))}
    </ul>
  );
}
