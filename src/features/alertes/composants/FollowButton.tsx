"use client";

import { useState } from "react";
import type { SavedOuting } from "@/features/preparation-sorties/logique/sortie/saved";
import { at, moment } from "@/features/alertes/composants/AlertDetail";
import { FollowMassif } from "@/features/alertes/composants/FollowMassif";
import { More } from "@/ui/composants/More";
import { frCompte } from "@/shared/i18n/fr-compte";
import { getFollows, setFollow, stopFollow, useFollows } from "@/features/alertes/donnees/follow-store";
import { comparedPoint, settle, snapshotBasis } from "@/features/alertes/logique/point";
import { localDay } from "@/features/preparation-sorties/logique/parcours/weather-slots";

const t = frCompte.alerts;

/** Ce qui est comparé pour cette sortie, en une phrase. */
function comparedLine(outing: SavedOuting): string {
  const point = comparedPoint(outing);
  if (!point) return outing.main ? t.unreadableTrack : t.followedNoTrack;
  if (point.from === "trace") return t.comparedTrack;
  const place = outing.prep!.place!;
  return place.kind === "massif" ? t.comparedMassif : t.comparedPlace(place.name);
}

/** « Suivre les changements » : la sortie gardée est comparée à chaque ouverture du site. Rien n'est demandé avant le clic. */
export function FollowButton({ outing, small }: { outing: SavedOuting; small?: boolean }) {
  const entry = useFollows()[outing.id];
  const followed = !!entry;
  const [failed, setFailed] = useState(false);
  const [busy, setBusy] = useState(false);

  const follow = async () => {
    setBusy(true);
    const now = Date.now();
    const basis = snapshotBasis(outing);
    const noted = setFollow(outing.id, { title: outing.title, followedAt: now, checkedAt: now, observation: { bulletins: {}, forecast: null }, basis, lastAlertDay: null, alert: null });
    setFailed(!noted);
    if (noted) {
      // L'instantané de départ : chargé à part, pour ne rien ajouter au poids de la page.
      const { observeOuting } = await import("@/features/alertes/donnees/follow-observe");
      const observation = await observeOuting(outing);
      const then = Date.now();
      // Arrêté ou modifié pendant l'attente : rien n'est renoté.
      const next = settle(getFollows()[outing.id], { followedAt: now, massif: null, basis }, observation, { today: localDay(new Date(then)), now: then });
      if (next) setFollow(outing.id, next);
    }
    setBusy(false);
  };

  return (
    <>
      <button
        type="button" data-follow-toggle className={small ? "button button-quiet button-petit" : "button button-quiet"} disabled={!followed && busy}
        onClick={() => (followed ? stopFollow(outing.id) : void follow())} aria-label={`${followed ? t.unfollow : t.follow} : ${outing.title}`}
      >
        {followed ? t.unfollow : t.follow}
      </button>
      {failed && <p role="alert" className="notice notice-warn">{t.followFailed}</p>}
      {followed && (
        <>
          <p className="hint" data-testid="follow-hint">{t.followedHint}</p>
          <p className="hint" data-testid="follow-point">{comparedLine(outing)}</p>
          {entry.restartedAt && entry.checkedAt > 0 && comparedPoint(outing) && (
            <p className="hint" data-testid="follow-restarted">{t.restarted(moment(entry.restartedAt))}{entry.massif != null && ` ${t.restartedMassif}`}</p>
          )}
          {entry.same?.map(({ source, publishedAt }) => (
            <p key={source} className="hint" data-testid="follow-same">{t.same(source, publishedAt === null ? t.publishedUnknown : at(publishedAt))}</p>
          ))}
          <FollowMassif outing={outing} />
          <More label={t.moreLabel}>{t.compared} {t.sentHint} {!outing.details.date && t.noDateHint} {t.settingsNote}</More>
        </>
      )}
    </>
  );
}
