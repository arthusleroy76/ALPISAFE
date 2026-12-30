"use client";

/** La saisie de la fiche de secours, chargée à la demande. Situe aussi la trace pour choisir les numéros. */
import { More } from "@/ui/composants/More";
import { useEffect } from "react";
import { useParcours } from "@/features/preparation-sorties/composants/parcours/PrepContext";
import { findAreas } from "@/features/preparation-sorties/donnees/elsewhere-contour";
import { areaKey, areaPoints, zonesOf } from "@/features/preparation-sorties/logique/secours/area";
import { CONTACT_MAX, CONTACT_PHONE_MAX, EMPTY_RESCUE, MEANS, withRescue, type Rescue } from "@/features/preparation-sorties/logique/secours/contact";
import { parseDays } from "@/features/preparation-sorties/logique/sortie/details";
import { withLiechtenstein } from "@/features/preparation-sorties/logique/secours/liechtenstein";
import { frSecours } from "@/shared/i18n/fr-secours";

const t = frSecours.form;

export default function RescueForm() {
  const { outing, update } = useParcours();
  const key = outing ? areaKey(outing) : "";
  const known = outing?.prep?.rescue?.area?.key === key;

  useEffect(() => {
    if (!outing || known || outing.status === "faite" || outing.status === "annulee") return;
    let cancelled = false;
    const points = areaPoints(outing);
    void findAreas(points).then((found) => {
      // Sans les limites, les numéros restent ceux d'un pays inconnu.
      if (!cancelled && found) update((now) => (areaKey(now) === key ? withRescue(now, { area: { key, zones: zonesOf(points, withLiechtenstein(points, found)) } }) : now));
    });
    return () => {
      cancelled = true;
    };
    // La clé dit à elle seule si le lieu ou la trace ont changé.
  }, [key, known, update]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!outing) return null;
  const rescue = outing.prep?.rescue ?? EMPTY_RESCUE;
  const set = (patch: Partial<Rescue>) => update((now) => withRescue(now, patch));
  if (outing.status === "faite" || outing.status === "annulee") {
    return <p className="prep-print"><button type="button" className="button" data-tone="danger" onClick={() => set({ name: "", phone: "" })}>{t.erase}</button></p>;
  }
  return (
    <fieldset className="prep-rescue-form prep-print">
      <legend>{t.title}</legend>
      <p className="hint">{t.optional} {t.kept} <More label="Prénom et téléphone">{t.keptMore}</More></p>
      <div className="prep-share-fields">
        <div className="field"><label>{t.name}<input type="text" autoComplete="off" maxLength={CONTACT_MAX} value={rescue.name} onChange={(event) => set({ name: event.target.value })} /></label></div>
        <div className="field"><label>{t.phone}<input type="tel" autoComplete="off" maxLength={CONTACT_PHONE_MAX} value={rescue.phone} onChange={(event) => set({ phone: event.target.value })} /></label></div>
        {/* Un jour noté qui ne vaut plus reste visible, pour le corriger. */}
        {((parseDays(outing.details.days) ?? 1) > 1 || rescue.worryDay) && (
          <div className="field"><label>{t.worryDay}<input type="date" value={rescue.worryDay} min={outing.details.date || undefined} onChange={(event) => set({ worryDay: event.target.value })} /></label></div>
        )}
        <div className="field"><label>{t.worryAt}<input type="time" value={rescue.worryAt} onChange={(event) => set({ worryAt: event.target.value })} /></label></div>
      </div>
      <fieldset>
        <legend>{t.means}</legend>
        <ul className="prep-checks">
          {MEANS.map((means) => (
            <li key={means}>
              <label>
                <input type="checkbox" checked={rescue.means.includes(means)} onChange={(event) => set({ means: event.target.checked ? [...rescue.means, means] : rescue.means.filter((item) => item !== means) })} />
                <span>{frSecours.meansLabels[means]}</span>
              </label>
            </li>
          ))}
        </ul>
      </fieldset>
    </fieldset>
  );
}
