import type { RouteOrigin } from "@/shared/gpx/types";
import { fr } from "@/shared/i18n/fr";

const t = fr.routes;

/** Ce que la licence CC BY-SA demande d'une trace camptocamp, en plus des liens voisins : les noms et son texte. */
export function RouteCredit({ origin }: { origin: RouteOrigin }) {
  return (
    <>
      <p className="hint">{origin.authors?.length ? t.authors(origin.authors) : t.authorsOnPage}</p>
      <p className="hint prep-links"><a href={origin.licence.url} target="_blank" rel="noopener">{t.licenceText}</a></p>
    </>
  );
}
