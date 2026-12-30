"use client";

import { useEffect, useMemo, useRef } from "react";
import { RouteRatings } from "@/features/preparation-sorties/composants/parcours/RouteRatings";
import { RouteSourceBlock } from "@/features/preparation-sorties/composants/parcours/RouteSourceBlock";
import { reviewOf, ReviewSheet } from "@/features/preparation-sorties/composants/relecture/ReviewSheet";
import type { SavedOuting } from "@/features/preparation-sorties/logique/sortie/saved";
import { keptAt } from "@/features/hors-ligne/logique/read-request";
import { openInPrep } from "@/features/preparation-sorties/logique/parcours/draft";
import { PREP_STEPS, prepHref, type PrepStepId } from "@/features/preparation-sorties/logique/parcours/prep";
import { parseGpx } from "@/shared/gpx/parse";
import { fr } from "@/shared/i18n/fr";

const t = fr.offline;

type Props = {
  outing: SavedOuting;
  /** L'étape de l'adresse demandée, sinon la dernière ouverte. */
  step: PrepStepId | null;
  online: boolean;
  /** Le réseau a manqué : la page a été rendue à une autre adresse, ou le navigateur se dit coupé. */
  cut: boolean;
  onBack: () => void;
};

/** `null` : aucune trace, ou illisible ; la feuille se lit quand même. */
function readTrack(text: string | undefined) {
  if (!text) return null;
  try {
    return parseGpx(text);
  } catch (error) {
    console.warn("Trace illisible", error);
    return null;
  }
}

/** Une préparation gardée, relue sans réseau : la feuille « Relire » en lecture seule. */
export function OfflinePreparation({ outing: stored, step, online, cut, onBack }: Props) {
  const outing = openInPrep(stored);
  const review = reviewOf(outing, new Date());
  const gpx = useMemo(() => readTrack(stored.main?.text), [stored.main?.text]);
  const title = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    scrollTo(0, 0);
    title.current?.focus({ preventScroll: true });
  }, [stored.id]);
  const when = keptAt(stored.savedAt) ?? t.undated;

  return (
    <article className="prep-page prep-relire">
      <header className="prep-head">
        <h1 ref={title} tabIndex={-1}>{PREP_STEPS.find((item) => item.id === "relire")!.title}</h1>
        <p className="notice notice-warn">{cut ? t.offlineHead(when) : t.head(when)}</p>
        <p className="hint">{online ? t.readOnlyOnline : t.readOnly}</p>
        <div className="row">
          {online && <a className="button button-primary" data-tone="valide" href={prepHref(step ?? outing.prep!.step, outing.id)}>{t.resume}</a>}
          <button type="button" className="button button-quiet button-petit" onClick={onBack}>{t.allOutings}</button>
        </div>
      </header>
      {review ? <ReviewSheet outing={outing} review={review} /> : <p>{fr.prepare.review.empty}</p>}
      <RouteRatings outing={outing} gpx={gpx} credit />
      <RouteSourceBlock outing={outing} gpx={gpx} />
      <p className="notice">{fr.emergency112}</p>
    </article>
  );
}
