"use client";

import { FollowButton } from "@/features/alertes/composants/FollowButton";
import { keepKeyboard } from "@/features/alertes/composants/follow-focus";
import { stopFollow, useFollows } from "@/features/alertes/donnees/follow-store";
import { comparedPoint } from "@/features/alertes/logique/point";
import type { SavedOuting } from "@/features/preparation-sorties/logique/sortie/saved";
import { frCompte } from "@/shared/i18n/fr-compte";

const t = frCompte.alerts;

/** Le suivi s'arrête de lui-même pour une sortie faite ou annulée. */
const over = ({ status }: SavedOuting) => status === "faite" || status === "annulee";

/** Suivre ou ne plus suivre. Une date passée ne se suit plus, elle peut seulement s'arrêter. */
export default function CarnetFollow({ outing, past = false }: { outing: SavedOuting; past?: boolean }) {
  const followed = !!useFollows()[outing.id];
  if (over(outing) || (!followed && (past || !comparedPoint(outing)))) return null;
  return (
    <div className="carnet-follow">
      {past ? (
        <button type="button" className="button button-quiet button-petit" aria-label={`${t.unfollow} : ${outing.title}`}
          onClick={() => keepKeyboard(outing.id, () => stopFollow(outing.id))}>{t.unfollow}</button>
      ) : (
        <FollowButton outing={outing} small />
      )}
    </div>
  );
}
