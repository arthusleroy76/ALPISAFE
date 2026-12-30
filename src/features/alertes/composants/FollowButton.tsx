"use client";

import { useState } from "react";
import type { SavedOuting } from "@/features/preparation-sorties/logique/sortie/saved";
import { at } from "@/features/alertes/composants/AlertDetail";
import { FollowMassif } from "@/features/alertes/composants/FollowMassif";
import { More } from "@/ui/composants/More";
import { frCompte } from "@/shared/i18n/fr-compte";
import { getFollows, setFollow, stopFollow, useFollows } from "@/features/alertes/donnees/follow-store";

const t = frCompte.alerts;

/** « Suivre les changements » : la sortie gardée est comparée à chaque ouverture du site. Rien n'est demandé avant le clic. */
export function FollowButton({ outing }: { outing: SavedOuting }) {
  const entry = useFollows()[outing.id];
  const followed = !!entry;
  const [failed, setFailed] = useState(false);
  const [busy, setBusy] = useState(false);

  const follow = async () => {
    setBusy(true);
    const now = Date.now();
    const noted = setFollow(outing.id, { title: outing.title, followedAt: now, checkedAt: now, observation: { bulletins: {}, forecast: null }, lastAlertDay: null, alert: null });
    setFailed(!noted);
    if (noted) {
      // L'instantané de départ : chargé à part, pour ne rien ajouter au poids de la page.
      const { observeOuting } = await import("@/features/alertes/donnees/follow-observe");
      const observation = await observeOuting(outing);
      // Arrêté pendant l'attente : rien n'est renoté.
      if (getFollows()[outing.id]) setFollow(outing.id, { title: outing.title, followedAt: now, checkedAt: Date.now(), observation, lastAlertDay: null, alert: null });
    }
    setBusy(false);
  };

  return (
    <>
      {followed ? (
        <button type="button" className="button button-quiet" data-tone="danger" onClick={() => stopFollow(outing.id)} aria-label={`${t.unfollow} : ${outing.title}`}>{t.unfollow}</button>
      ) : (
        <button type="button" className="button button-quiet" data-tone="valide" disabled={busy} onClick={() => void follow()} aria-label={`${t.follow} : ${outing.title}`}>{t.follow}</button>
      )}
      {failed && <p role="alert" className="notice notice-warn">{t.followFailed}</p>}
      {followed && (
        <>
          <p className="hint" data-testid="follow-hint">{t.followedHint}</p>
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
