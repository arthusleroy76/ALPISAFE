"use client";

import { useId, type MouseEvent } from "react";
import { flushSync } from "react-dom";
import { useRefuges } from "@/features/refuges/composants/useRefuges";
import type { HutArea, NearHut } from "@/features/refuges/logique/refuges";
import { HUTS_MAX, keepHut } from "@/features/preparation-sorties/logique/sortie/huts";
import { HUT_MAX } from "@/features/preparation-sorties/logique/parcours/prep";
import { momentText } from "@/features/preparation-sorties/logique/parcours/states";
import { localDay } from "@/features/preparation-sorties/logique/parcours/weather-slots";
import { fr } from "@/shared/i18n/fr";
import { organisationTexts } from "@/shared/i18n/fr-organisation";
import { providers } from "@/shared/providers";
import { formatDistance, formatElevation } from "@/shared/trace/format";
import { useParcours } from "./PrepContext";
import "./huts.css";

const t = organisationTexts;
const SHOWN = 8;

/**
 * La recherche refuges.info de l’étape Organisation. Noter n’est pas choisir : « Choisir », offert avec `onPick`,
 * remplit le refuge de la nuit. `area` à `null` : la trace jointe n’est pas encore lue.
 */
export function HutSearch({ area, onPick }: { area: HutArea | null; onPick?: (name: string) => void }) {
  const { outing, update } = useParcours();
  const { search, find } = useRefuges();
  const prefix = useId();
  if (!providers.refuges.enabled || !outing) return null;
  // Les distances se disent d'après la zone de la réponse, pas d'après celle de l'écran.
  const along = search.step === "found" && search.area.kind === "track";
  const isKept = (hut: NearHut) => outing.huts.some((kept) => kept.id === hut.id);
  const full = outing.huts.length >= HUTS_MAX;
  const note = (event: MouseEvent<HTMLButtonElement>, hut: NearHut) => {
    const row = event.currentTarget.closest("li");
    flushSync(() => update((now) => ({ ...now, huts: keepHut(now.huts, hut, localDay(new Date())) })));
    // Le bouton actionné vient de disparaître : la mention qui le remplace est lue avec le nom.
    row?.querySelector<HTMLElement>(".prep-noted")?.focus();
  };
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
                  {isKept(hut) ? (
                    <p className="hint prep-noted" tabIndex={-1}>{fr.refuges.kept}<span className="sr-only"> : {hut.name}</span></p>
                  ) : !full && (
                    <button type="button" className="button button-quiet button-petit" data-tone="valide" onClick={(event) => note(event, hut)}>
                      {fr.refuges.keep}<span className="sr-only"> : {hut.name}</span>
                    </button>
                  )}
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
