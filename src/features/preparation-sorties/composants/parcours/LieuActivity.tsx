"use client";

import { droppedScales } from "@/features/preparation-sorties/logique/dangers/activity";
import { ACTIVITIES, withActivity, type ActivityId } from "@/features/preparation-sorties/logique/sortie/rating";
import type { SavedOuting } from "@/features/preparation-sorties/logique/sortie/saved";
import { frActivite as t } from "@/shared/i18n/fr-activite";
import { useParcours } from "./PrepContext";

const scaleLines = (dropped: ReturnType<typeof droppedScales>) => dropped.map(({ label, grade }) => t.scaleDropped(label, grade));

/** Ce qu'un nouvel itinéraire a fait à l'activité. */
export const routeNotice = (activity: ActivityId | "", dropped: ReturnType<typeof droppedScales>) => {
  const label = ACTIVITIES.find((item) => item.id === activity)?.label;
  return [label ? t.fromRoute(label) : t.removed, ...scaleLines(dropped)];
};

/** Le même champ que la cotation de la sortie : un référentiel retiré par le changement est nommé. */
export function LieuActivity({ outing, notice, onNotice }: { outing: SavedOuting; notice: string[]; onNotice: (lines: string[]) => void }) {
  const { update } = useParcours();
  const choose = (activity: ActivityId | "") => {
    onNotice(scaleLines(droppedScales(outing, activity)));
    update((now) => {
      const prep = { ...now.prep! };
      delete prep.activityFromRoute;
      return { ...now, rating: withActivity(now.rating, activity), prep };
    });
  };
  return (
    <div className="prep-date" id="activite">
      <div className="field">
        <label>
          {t.label}
          <select value={outing.rating.activity} onChange={(event) => choose(event.target.value as ActivityId | "")}>
            <option value="">{t.none}</option>
            {ACTIVITIES.map((item) => <option key={item.id} value={item.id}>{item.label}</option>)}
          </select>
        </label>
      </div>
      <div role="status">{notice.map((line) => <p key={line} className="notice notice-warn">{line}</p>)}</div>
    </div>
  );
}
