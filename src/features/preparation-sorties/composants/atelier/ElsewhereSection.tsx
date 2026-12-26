import { elsewhere, type ElsewhereLink } from "@/features/preparation-sorties/logique/sortie/elsewhere";
import type { ParsedGpx } from "@/shared/gpx/types";
import type { Point } from "@/features/meteo-avalanches/meteo/logique/forecast";
import { elsewhereTexts as t } from "@/shared/i18n/fr-elsewhere";

/** Liens sortants par besoin, replié : un lien ne demande rien au site tant qu'on ne clique pas. */
export function ElsewhereSection({ gpx }: { gpx: ParsedGpx }) {
  const start = gpx.segments[0]?.points[0];
  return start ? <ElsewhereAt point={{ lat: start.lat, lng: start.lon }} /> : null;
}

/** Le même bloc pour un simple point ; `privacy` dit lequel part dans les liens marqués. */
export function ElsewhereAt({ point, privacy = t.privacy }: { point: Point; privacy?: string }) {
  return (
    <details className="more" data-testid="elsewhere">
      <summary>{t.title}</summary>
      <div className="stack">
        <p className="hint">{t.intro}</p>
        <p className="hint">{privacy}</p>
        {elsewhere(point).map((group) => (
          <section key={group.need} aria-label={t.needs[group.need]}>
            <h3>{t.needs[group.need]}</h3>
            {group.need === "past" && <p className="hint">{t.pastLimit}</p>}
            <ElsewhereLinks links={group.links} />
          </section>
        ))}
      </div>
    </details>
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
