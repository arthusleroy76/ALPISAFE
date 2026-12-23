import { elsewhere } from "@/domain/outing/elsewhere";
import type { ParsedGpx } from "@/domain/gpx/types";
import { elsewhereTexts as t } from "@/i18n/fr-elsewhere";

/** Liens sortants par besoin, replié : un lien ne demande rien au site tant qu'on ne clique pas. */
export function ElsewhereSection({ gpx }: { gpx: ParsedGpx }) {
  const start = gpx.segments[0]?.points[0];
  if (!start) return null;
  return (
    <details className="more" data-testid="elsewhere">
      <summary>{t.title}</summary>
      <div className="stack">
        <p className="hint">{t.intro}</p>
        <p className="hint">{t.privacy}</p>
        {elsewhere({ lat: start.lat, lng: start.lon }).map((group) => (
          <section key={group.need} aria-label={t.needs[group.need]}>
            <h3>{t.needs[group.need]}</h3>
            <ul>
              {group.links.map((link) => (
                <li key={link.id}>
                  <a href={link.url} target="_blank" rel="noopener noreferrer">{t.sites[link.id].name}</a>
                  {link.sendsPoint && <> <span className="pill">{t.withPoint}</span></>} : {t.sites[link.id].what}
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>
    </details>
  );
}
