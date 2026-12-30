"use client";

import type { ReactNode } from "react";
import { ChecklistSection } from "@/features/preparation-sorties/composants/atelier/ChecklistSection";
import { PackSection } from "@/features/preparation-sorties/composants/atelier/PackSection";
import { PartySection } from "@/features/preparation-sorties/composants/atelier/PartySection";
import { ReminderSection } from "@/features/preparation-sorties/composants/atelier/ReminderSection";
import { glacierCrossing, reliefFor } from "@/features/preparation-sorties/logique/dangers/shown";
import { withContent } from "@/features/preparation-sorties/logique/parcours/draft";
import { setHolder, type Item } from "@/features/preparation-sorties/logique/sortie/checklist";
import type { SavedOuting } from "@/features/preparation-sorties/logique/sortie/saved";
import { organisationTexts } from "@/shared/i18n/fr-organisation";
import { frRappel } from "@/shared/i18n/fr-rappel";
import { frPorteurs } from "@/shared/i18n/fr-porteurs";
import { frSac } from "@/shared/i18n/fr-sac";
import { ByPerson, Holders } from "./Holders";
import { useParcours } from "./PrepContext";
import "./kit.css";

const t = organisationTexts;

function Fold({ title, count, children }: { title: string; count?: string; children: ReactNode }) {
  return (
    <details className="prep-sub">
      <summary><span>{title}</span> {count && <span className="hint">{count}</span>}</summary>
      {children}
    </details>
  );
}

/**
 * Le contenu du bloc « Matériel » : les mêmes composants et les mêmes champs de la sortie que les outils de la carte,
 * lus ensuite par la fiche. Les modèles, le matériel gardé et les cases du rappel restent ceux de l'appareil.
 */
export default function KitBody({ outing }: { outing: SavedOuting }) {
  const { update } = useParcours();
  const setChecklist = (checklist: Item[]) => update((now) => (checklist === now.checklist ? now : { ...now, checklist }));
  const { participants } = outing.details;
  const glacier = glacierCrossing(reliefFor(outing));
  return (
    <>
      <ChecklistSection
        titled={false} addText={{ field: t.line, button: t.addLine }}
        items={outing.checklist} activity={outing.rating.activity} days={outing.details.days} onChange={setChecklist}
        under={participants.length ? (item) => <Holders item={item} participants={participants} onSet={(name, on) => setChecklist(setHolder(outing.checklist, item.label, name, on, participants))} /> : undefined}
      />
      {participants.length > 0 && outing.checklist.length > 0 && (
        <Fold title={frPorteurs.title}>
          <ByPerson items={outing.checklist} participants={participants} />
        </Fold>
      )}
      <Fold title={frRappel.title}>
        <ReminderSection titled={false} glacier={glacier} outingKey={outing.id} items={outing.checklist} activity={outing.rating.activity} date={outing.details.date || (outing.prep?.period?.from ?? "")} onChange={setChecklist} />
      </Fold>
      <Fold title={frSac.pack} count={outing.pack.length ? frSac.lines(outing.pack.length) : undefined}>
        <PackSection titled={false} lines={outing.pack} onChange={(pack) => update((now) => ({ ...now, pack }))} />
      </Fold>
      <Fold title={frSac.party}>
        {participants.length ? (
          <PartySection roster={false} details={outing.details} onChange={({ checks }) => update((now) => withContent(now, "organisation", { details: { checks } }))} />
        ) : (
          <p className="hint">{frSac.noPerson}</p>
        )}
      </Fold>
    </>
  );
}
