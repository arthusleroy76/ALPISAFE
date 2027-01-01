"use client";

/** Noter un lieu du catalogue trouvé par son nom. La fiche complète est lue au geste : sans elle, rien n’est noté. */
import { useRef, useState } from "react";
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

type Answer = { step: "reading" | "unread" } | { step: "noted" | "full"; hut: NewHut };

const notedText = (hut: NewHut) => `${fr.refuges.kept} : ${hut.name}`;

export function CatalogueKeep({ announce }: { announce: (text: string) => void }) {
  const { outing, update } = useParcours();
  const [open, setOpen] = useState(false);
  const [answer, setAnswer] = useState<Answer | null>(null);
  const root = useRef<HTMLDivElement>(null);
  const said = useRef<HTMLParagraphElement>(null);
  /** Le dernier choix : lui seul écrit le message. Toute fiche lue est notée, même après un autre choix. */
  const latest = useRef(0);
  if (!providers.catalogue.enabled || !outing) return null;

  const pick = async (point: Point) => {
    const ticket = ++latest.current;
    const sortie = outing.id;
    setAnswer({ step: "reading" });
    announce("");
    const today = localDay(new Date());
    // Pas d’arrêt au départ de l’écran : changer d’étape ne défait pas le choix.
    const hut = await readStructure(point.id, point)
      .then((read) => (read.status === "ok" ? catalogueHut(read.structure, today) : null))
      .catch(() => null);
    if (!hut) {
      if (ticket === latest.current) setAnswer({ step: "unread" });
      return;
    }
    let step: "noted" | "full" | null = null;
    flushSync(() => {
      update((now) => {
        if (now.id !== sortie) return now;
        const huts = keepHut(now.huts, hut, today);
        step = isKept(huts, hut) ? "noted" : "full";
        return huts === now.huts ? now : { ...now, huts };
      });
      if (step && ticket === latest.current) setAnswer({ step, hut });
    });
    if (!step || ticket !== latest.current) return;
    if (root.current?.closest("details")?.open === false) return announce(step === "noted" ? notedText(hut) : `${t.notKept(hut.name)} ${fr.refuges.keepFull}`);
    // Le focus n’est repris que resté là où le choix l’a laissé : le champ vidé.
    const field = root.current?.querySelector<HTMLInputElement>('input[type="search"]');
    if (step === "noted" && field && document.activeElement === field && !field.value) said.current?.focus();
  };

  const noted = answer?.step === "noted" && isKept(outing.huts, answer.hut) ? answer.hut : null;
  return (
    <div ref={root} className="prep-huts">
      <button type="button" className="button" aria-expanded={open} onClick={() => setOpen(!open)}>{t.byName}</button>
      {open && <CatalogueSearch label={t.nameLabel} action={t.keepNamed} picked={() => ""} fieldClass="field" onPick={(point) => void pick(point)} />}
      {/* Toujours là, recherche refermée comprise. Enveloppée : vide, `.prep-huts > [role="status"]` la retirerait. */}
      <div>
        <p ref={said} role="status" className={noted ? "hint prep-noted" : "hint"} tabIndex={-1}>
          {noted ? notedText(noted) : answer?.step === "reading" ? t.sheetReading : ""}
        </p>
      </div>
      {answer?.step === "unread" && <p role="alert" className="notice notice-warn">{t.sheetUnread}</p>}
      {answer?.step === "full" && outing.huts.length >= HUTS_MAX && <p role="alert" className="notice notice-warn">{t.notKept(answer.hut.name)} {fr.refuges.keepFull}</p>}
    </div>
  );
}
