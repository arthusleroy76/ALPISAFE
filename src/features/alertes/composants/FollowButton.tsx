"use client";

import { useState } from "react";
import type { SavedOuting } from "@/features/preparation-sorties/logique/sortie/saved";
import { at, moment } from "@/features/alertes/composants/AlertDetail";
import { keepKeyboard } from "@/features/alertes/composants/follow-focus";
import { FollowMassif } from "@/features/alertes/composants/FollowMassif";
import { More } from "@/ui/composants/More";
import { frAlertes as t } from "@/shared/i18n/fr-alertes";
import { getFollows, setFollow, stopFollow, useFollows } from "@/features/alertes/donnees/follow-store";
import { comparedPoint, settle, snapshotBasis } from "@/features/alertes/logique/point";
import { localDay } from "@/features/preparation-sorties/logique/parcours/weather-slots";

/** Ce qui est comparé pour cette sortie, en une phrase. */
function comparedLine(outing: SavedOuting): string {
  const point = comparedPoint(outing);
  if (!point) return outing.main ? t.unreadableTrack : t.followedNoTrack;
  const dated = !!outing.details.date;
  const place = outing.prep?.place;
  const line = point.from === "trace" || !place ? t.comparedTrack(dated) : place.kind === "massif" ? t.comparedMassif : t.comparedPlace(place.name, dated);
  return dated ? line : `${line} ${t.noForecast}`;
}

/**
 * « Suivre les changements » : la sortie gardée est comparée à chaque ouverture du site. Rien n'est demandé avant le clic.
 * `small` : dans « Mes préparations », où les réglages sont repliés et où l'alerte affichée porte déjà l'arrêt du suivi.
 */
export function FollowButton({ outing, small }: { outing: SavedOuting; small?: boolean }) {
  const entry = useFollows()[outing.id];
  const followed = !!entry;
  const [failed, setFailed] = useState(false);

  const follow = async () => {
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
  };

  const settings = followed && (
    <>
      <p className="hint" data-testid="follow-hint">{t.followedHint}</p>
      <FollowMassif outing={outing} />
      <More label={t.moreLabel}>{t.compared} {outing.details.date ? t.sentHint : `${t.sentUndated} ${t.noDateHint}`} {t.settingsNote}</More>
    </>
  );
  return (
    <>
      {!(small && entry?.alert) && (
        <button
          type="button" data-follow-toggle className={small ? "button button-quiet button-petit" : "button button-quiet"} data-tone={followed ? "danger" : "valide"}
          onClick={() => (followed ? keepKeyboard(outing.id, () => stopFollow(outing.id)) : void follow())} aria-label={`${followed ? t.unfollow : t.follow} : ${outing.title}`}
        >
          {followed ? t.unfollow : t.follow}
        </button>
      )}
      {failed && <p role="alert" className="notice notice-warn">{t.followFailed}</p>}
      {followed && (
        <>
          <p className="hint" data-testid="follow-point">{comparedLine(outing)}</p>
          {entry.restartedAt && entry.checkedAt > 0 && comparedPoint(outing) && (
            <p className="hint" data-testid="follow-restarted">{t.restarted(moment(entry.restartedAt))}{entry.massif != null && ` ${t.restartedMassif}`}</p>
          )}
          {entry.same?.map(({ source, publishedAt }) => (
            <p key={source} className="hint" data-testid="follow-same">{t.same(source, publishedAt === null ? t.publishedUnknown : at(publishedAt))}</p>
          ))}
          {small ? <details className="more"><summary className="button button-quiet button-petit">{t.settings}</summary>{settings}</details> : settings}
        </>
      )}
    </>
  );
}
