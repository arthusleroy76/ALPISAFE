"use client";

import { useId } from "react";
import { useRefuges } from "@/features/refuges/composants/useRefuges";
import type { HutArea } from "@/features/refuges/logique/refuges";
import { HUTS_MAX } from "@/features/preparation-sorties/logique/sortie/huts";
import { HUT_MAX } from "@/features/preparation-sorties/logique/parcours/prep";
import { momentText } from "@/features/preparation-sorties/logique/parcours/states";
import { fr } from "@/shared/i18n/fr";
import { organisationTexts } from "@/shared/i18n/fr-organisation";
import { providers } from "@/shared/providers";
import { formatDistance, formatElevation } from "@/shared/trace/format";
import { KeepHut } from "./KeepHut";
import { useParcours } from "./PrepContext";
import "./huts.css";

const t = organisationTexts;
const SHOWN = 8;

/**
 * La recherche refuges.info de l’étape Organisation. Noter n’est pas choisir : « Choisir », offert avec `onPick`,
 * remplit le refuge de la nuit. `area` à `null` : la trace jointe n’est pas encore lue.
 */
export function HutSearch({ area, onPick }: { area: HutArea | null; onPick?: (name: string) => void }) {
  const { outing } = useParcours();
  const { search, find } = useRefuges();
  const prefix = useId();
  if (!providers.refuges.enabled || !outing) return null;
  // Les distances se disent d'après la zone de la réponse, pas d'après celle de l'écran.
  const along = search.step === "found" && search.area.kind === "track";
  const full = outing.huts.length >= HUTS_MAX;
  return (
    <div className="prep-huts">
      <button type="button" className="button" disabled={!area || search.step === "asking"} onClick={() => area && void find(area)}>{t.find}</button>
      <p role="status" className="hint">{search.step === "asking" ? t.finding : ""}</p>
      {search.step === "failed" && <p role="alert" className="notice notice-warn">{t.failed}</p>}
      {search.step === "found" && (
        <>
          {!search.answer.huts.length && <p className="hint">{t.none(along)}</p>}
          <ul className="prep-list">
            {search.answer.huts.slice(0, SHOWN).map((hut) => {
              const facts = `${prefix}${hut.id}`;
              const line = [hut.kind, hut.altitude !== null ? formatElevation(hut.altitude) : fr.refuges.noAltitude, t.distance(hut.distanceM < 100 ? t.closer : formatDistance(hut.distanceM), along), hut.state ? fr.refuges.state(hut.state) : fr.refuges.noState].filter(Boolean).join(" · ");
              return (
                <li key={hut.id}>
                  {onPick ? (
                    <button type="button" aria-label={t.choose(hut.name)} aria-describedby={facts} onClick={() => onPick(hut.name.slice(0, HUT_MAX))}>
                      <strong>{hut.name}</strong>
                      <span id={facts}>{line}</span>
                      <em aria-hidden="true">{t.around.choose}</em>
                    </button>
                  ) : (
                    <p className="prep-hut-row">
                      <strong>{hut.name}</strong>
                      <span>{line}</span>
                    </p>
                  )}
                  <KeepHut hut={hut} />
                </li>
              );
            })}
          </ul>
          {full && <p className="hint">{fr.refuges.keepFull}</p>}
          <p className="hint">{[t.source(momentText(search.answer.askedAt)), (search.answer.truncated || search.answer.huts.length > SHOWN) && t.truncated].filter(Boolean).join(" ")}</p>
        </>
      )}
    </div>
  );
}
