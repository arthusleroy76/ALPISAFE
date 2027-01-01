"use client";

/** Noter un lieu du catalogue trouvé par son nom. La fiche complète est lue au geste : sans elle, rien n’est noté. */
import { useEffect, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { CatalogueSearch } from "@/features/refuges/composants/catalogue/CatalogueSearch";
import { readStructure } from "@/features/refuges/composants/catalogue/useCatalogue";
import type { Point } from "@/features/refuges/logique/catalogue/points";
import { HUTS_MAX, isKept, keepHut, type NewHut } from "@/features/preparation-sorties/logique/sortie/huts";
import { catalogueHut } from "@/features/preparation-sorties/logique/sortie/huts-catalogue";
import { localDay } from "@/features/preparation-sorties/logique/parcours/weather-slots";
import { fr } from "@/shared/i18n/fr";
import { organisationTexts } from "@/shared/i18n/fr-organisation";
import { providers } from "@/shared/providers";
import { useParcours } from "./PrepContext";

const t = organisationTexts;

type Answer = { step: "reading" | "unread" | "full" } | { step: "noted"; hut: NewHut };

export function CatalogueKeep() {
  const { outing, update } = useParcours();
  const [open, setOpen] = useState(false);
  const [answer, setAnswer] = useState<Answer | null>(null);
  const noted = useRef<HTMLParagraphElement>(null);
  const asked = useRef(0);
  // Une fiche qui arrive après le départ de l’écran n’est plus notée.
  useEffect(() => () => void asked.current++, []);
  if (!providers.catalogue.enabled || !outing) return null;

  const pick = async (point: Point) => {
    const ticket = ++asked.current;
    setAnswer({ step: "reading" });
    const today = localDay(new Date());
    const hut = await readStructure(point.id, point)
      .then((read) => (read.status === "ok" ? catalogueHut(read.structure, today) : null))
      .catch(() => null);
    if (ticket !== asked.current) return;
    if (!hut) return setAnswer({ step: "unread" });
    let kept = false;
    flushSync(() => {
      update((now) => {
        const huts = keepHut(now.huts, hut, today);
        kept = isKept(huts, hut);
        return huts === now.huts ? now : { ...now, huts };
      });
      setAnswer(kept ? { step: "noted", hut } : { step: "full" });
    });
    noted.current?.focus();
  };

  return (
    <div className="prep-huts">
      <button type="button" className="button" aria-expanded={open} onClick={() => setOpen(!open)}>{t.byName}</button>
      {open && (
        <>
          <CatalogueSearch label={t.nameLabel} action={t.keepNamed} picked={t.chosen} fieldClass="field" onPick={(point) => void pick(point)} />
          <p role="status" className="hint">{answer?.step === "reading" ? t.sheetReading : ""}</p>
          {answer?.step === "unread" && <p role="alert" className="notice notice-warn">{t.sheetUnread}</p>}
          {answer?.step === "noted" && isKept(outing.huts, answer.hut) && (
            <p ref={noted} className="hint prep-noted" tabIndex={-1}>{fr.refuges.kept} : {answer.hut.name}</p>
          )}
          {answer?.step === "full" && outing.huts.length >= HUTS_MAX && <p className="hint">{fr.refuges.keepFull}</p>}
        </>
      )}
    </div>
  );
}
